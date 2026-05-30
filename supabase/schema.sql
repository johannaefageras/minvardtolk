-- =============================================================================
-- Vårdtolken – databasschema
-- =============================================================================
-- Postgres / Supabase. Kör i Supabase SQL Editor eller via migration.
--
-- Designprinciper bakom schemat:
--   * Dataminimering: originaltext sparas bara om användaren aktivt valt det.
--   * Hård åtkomstisolering: Row Level Security på varje tabell, allt låst till
--     auth.uid(). Ingen användare kan nå någon annans data.
--   * Rätten att bli glömd: radering är faktisk radering (DELETE), inte flaggor.
--     Kaskadradering ser till att allt försvinner när kontot tas bort.
--
-- OBS: Välj en EU-region (t.ex. Frankfurt) för Supabase-projektet, så att
--      hälsodatan i din egen databas lagras inom EU.
-- =============================================================================


-- =============================================================================
-- TABELL: profiles  (appspecifik profil + samtycke)
-- =============================================================================
-- En rad per användare. Speglar INTE e-post/lösenord – de bor i auth.users.
-- Här ligger bara appspecifik data: visningsnamn och, viktigast, samtycke.
--
-- Samtycket är den rättsliga grunden för att behandla hälsodata (GDPR art.
-- 9.2 a, uttryckligt samtycke). Det måste kunna BEVISAS (när, vilken
-- policyversion) och ÅTERKALLAS. Därför ligger det i databasen, inte i klienten.
create table public.profiles (
  user_id                uuid        primary key references auth.users (id) on delete cascade,
  display_name           text,
  pronoun                text,

  -- Samtyckesspårning. consent_given_at = null betyder att samtycke inte givits
  -- ännu – appen bör då inte tillåta att hälsodata behandlas eller sparas.
  consent_given_at       timestamptz,
  consent_policy_version text,
  consent_withdrawn_at   timestamptz,

  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

comment on table  public.profiles                      is 'Appspecifik profil och samtyckesstatus. E-post/lösenord ligger i auth.users.';
comment on column public.profiles.consent_given_at     is 'När uttryckligt samtycke gavs. NULL = ej givet.';
comment on column public.profiles.consent_policy_version is 'Vilken version av integritetspolicyn samtycket gällde.';
comment on column public.profiles.consent_withdrawn_at is 'Sätts om användaren återkallar sitt samtycke.';


-- =============================================================================
-- TABELL: translations  (sparade översättningar / arkivet)
-- =============================================================================
create table public.translations (
  id              uuid        primary key default gen_random_uuid(),
  user_id         uuid        not null references auth.users (id) on delete cascade,

  -- Titel sätts automatiskt (datum + början av översättningen) i applikationen.
  -- Lagras som vanlig kolumn så att den kan visas i arkivlistan utan att läsa
  -- hela texten.
  title           text        not null,

  -- Översättningen sparas alltid. Originaltexten är frivillig (dataminimering):
  -- null om användaren valt att inte spara den.
  translated_text text        not null,
  original_text   text,

  created_at      timestamptz not null default now()
);

comment on table  public.translations              is 'Sparade översättningar. Originaltext frivillig per post (dataminimering).';
comment on column public.translations.original_text is 'NULL om användaren valt att inte spara originalet.';

-- Snabb listning av en användares arkiv, nyast först.
create index translations_user_created_idx
  on public.translations (user_id, created_at desc);


-- =============================================================================
-- TABELL: chat_sessions  (en chattkonversation)
-- =============================================================================
-- Chatten sparas mellan sessioner men kan rensas av användaren när som helst.
-- En session är en tråd; meddelandena ligger i chat_messages.
create table public.chat_sessions (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null references auth.users (id) on delete cascade,
  title       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.chat_sessions is 'En chattkonversation. Raderas på användarens begäran eller med kontot.';

create index chat_sessions_user_updated_idx
  on public.chat_sessions (user_id, updated_at desc);


-- =============================================================================
-- TABELL: chat_messages  (enskilda meddelanden i en session)
-- =============================================================================
create table public.chat_messages (
  id          uuid        primary key default gen_random_uuid(),
  session_id  uuid        not null references public.chat_sessions (id) on delete cascade,
  user_id     uuid        not null references auth.users (id) on delete cascade,

  role        text        not null check (role in ('user', 'assistant')),
  content     text        not null,

  created_at  timestamptz not null default now()
);

comment on table  public.chat_messages      is 'Meddelanden i en chattsession. user_id dupliceras för enkel och säker RLS.';
comment on column public.chat_messages.role is 'Avsändare: user eller assistant.';

-- Hämta en sessions meddelanden i ordning.
create index chat_messages_session_created_idx
  on public.chat_messages (session_id, created_at);


-- =============================================================================
-- KOPPLING: vilka översättningar en chattsession har som kontext
-- =============================================================================
-- Många-till-många mellan sessioner och översättningar (de "ibockade").
-- on delete cascade åt båda håll: tas en översättning eller en session bort,
-- försvinner kopplingen.
create table public.chat_session_translations (
  session_id      uuid not null references public.chat_sessions (id) on delete cascade,
  translation_id  uuid not null references public.translations (id) on delete cascade,
  user_id         uuid not null references auth.users (id)          on delete cascade,
  primary key (session_id, translation_id)
);

comment on table public.chat_session_translations is 'Vilka översättningar som är valda som kontext för en chattsession.';


-- =============================================================================
-- updated_at-trigger för chat_sessions
-- =============================================================================
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger chat_sessions_touch_updated_at
  before update on public.chat_sessions
  for each row
  execute function public.touch_updated_at();

create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row
  execute function public.touch_updated_at();


-- =============================================================================
-- Auto-skapa profilrad vid registrering
-- =============================================================================
-- Ser till att varje ny användare får en profilrad direkt, så att appen alltid
-- kan räkna med att den finns (samtyckesfälten är då null tills användaren
-- aktivt samtycker i gränssnittet).
-- OBS: Förlitar sig på att registreringen skickar { consent: 'true',
-- policy_version: '<version>' } som raw_user_meta_data. Appen validerar
-- samtyckeskryssrutan server-side INNAN signUp och sätter metadatan där –
-- en rå klientflagga litas aldrig på (se routes/auth/+page.server.ts).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  -- Samtycket skickas som signUp-metadata och skrivs här, atomiskt med att
  -- profilraden skapas. Då kan ett konto aldrig existera utan att samtycket
  -- (om det gavs) lagrats i samma steg. consent_* förblir null om metadata
  -- saknar 'consent' = 'true'.
  insert into public.profiles (user_id, consent_given_at, consent_policy_version)
  values (
    new.id,
    case when new.raw_user_meta_data->>'consent' = 'true' then now() end,
    case when new.raw_user_meta_data->>'consent' = 'true'
         then new.raw_user_meta_data->>'policy_version' end
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();


-- =============================================================================
-- ROW LEVEL SECURITY
-- =============================================================================
-- Aktivera RLS och tillåt bara den inloggade användaren att se/röra sin egen
-- data. Utan dessa policyer är tabellerna helt stängda när RLS är på – så varje
-- tabell behöver explicita policyer.
--
-- Mönstret är medvetet enkelt och likadant överallt: user_id = auth.uid().
-- Därför dupliceras user_id även i chat_messages och kopplingstabellen, så att
-- ingen policy behöver göra en join för att avgöra ägarskap. Enklare policyer
-- är lättare att granska och svårare att råka göra fel.

alter table public.profiles                   enable row level security;
alter table public.translations               enable row level security;
alter table public.chat_sessions              enable row level security;
alter table public.chat_messages              enable row level security;
alter table public.chat_session_translations  enable row level security;

-- profiles
create policy "egen profil – select"
  on public.profiles for select
  using (auth.uid() = user_id);

create policy "egen profil – insert"
  on public.profiles for insert
  with check (auth.uid() = user_id);

create policy "egen profil – update"
  on public.profiles for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- translations
create policy "egna översättningar – select"
  on public.translations for select
  using (auth.uid() = user_id);

create policy "egna översättningar – insert"
  on public.translations for insert
  with check (auth.uid() = user_id);

create policy "egna översättningar – update"
  on public.translations for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "egna översättningar – delete"
  on public.translations for delete
  using (auth.uid() = user_id);

-- chat_sessions
create policy "egna sessioner – select"
  on public.chat_sessions for select
  using (auth.uid() = user_id);

create policy "egna sessioner – insert"
  on public.chat_sessions for insert
  with check (auth.uid() = user_id);

create policy "egna sessioner – update"
  on public.chat_sessions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "egna sessioner – delete"
  on public.chat_sessions for delete
  using (auth.uid() = user_id);

-- chat_messages
create policy "egna meddelanden – select"
  on public.chat_messages for select
  using (auth.uid() = user_id);

create policy "egna meddelanden – insert"
  on public.chat_messages for insert
  with check (auth.uid() = user_id);

create policy "egna meddelanden – delete"
  on public.chat_messages for delete
  using (auth.uid() = user_id);

-- chat_session_translations
create policy "egna kopplingar – select"
  on public.chat_session_translations for select
  using (auth.uid() = user_id);

create policy "egna kopplingar – insert"
  on public.chat_session_translations for insert
  with check (auth.uid() = user_id);

create policy "egna kopplingar – delete"
  on public.chat_session_translations for delete
  using (auth.uid() = user_id);

-- =============================================================================
-- Not om radering av konto:
--   Själva användaren raderas i auth.users (kräver service-role-nyckeln,
--   server-side). Tack vare "on delete cascade" på user_id i alla tabeller
--   försvinner översättningar, sessioner, meddelanden och kopplingar
--   automatiskt när användaren tas bort. Detta är "rätten att bli glömd" i
--   praktiken – faktisk radering, inga kvarvarande flaggade rader.
-- =============================================================================
