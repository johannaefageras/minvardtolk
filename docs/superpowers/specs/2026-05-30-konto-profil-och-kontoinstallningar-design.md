# Design: Profil- och kontoinställningspaneler på /konto

Datum: 2026-05-30

## Bakgrund

`/konto`-sidan har idag fyra sektioner: en "Inloggad som"-panel (e-post +
utloggning), en samtyckespanel, och en danger zone för radering, samt ett
huvud. Vi vill ge användaren två tydligt åtskilda områden — en **profil** (vem
man är i appen) och **kontoinställningar** (inloggningsuppgifter) — och göra
integritetspolicyn läsbar igen efter att man samtyckt.

`profiles`-tabellen har redan en oanvänd kolumn `display_name`. E-post och
lösenord bor i `auth.users` (Supabase Auth), inte i `profiles`.

## Mål

1. Ny **Profil**-panel överst: visningsnamn (tilltalsnamn) och pronomen.
2. Befintlig "Inloggad som"-panel blir **Kontoinställningar**: e-post,
   lösenordsbyte och utloggning.
3. **Samtyckespanelen** får en länk för att läsa integritetspolicyn igen.
4. En fristående, läsbar policysida.

## Datamodell

`profiles.display_name` finns redan. En kolumn läggs till:

```sql
alter table public.profiles add column pronoun text;
```

- Uppdatera `supabase/schema.sql` (lägg `pronoun text` i `profiles`).
- Skapa `supabase/migrations/0001_add_profile_pronoun.sql` med `ALTER`-satsen
  ovan. Repot har ingen migrationskatalog idag; detta startar en, så att en
  redan utrullad databas kan uppdateras utan att hela schemat körs om.

`pronoun` lagras som fri text i databasen men begränsas i applikationen till
`'' | 'hon' | 'han' | 'hen'`. Tomt = inget angivet.

## Panellayout (ny ordning)

1. **Profil** (ny, överst, eyebrow "Profil")
   - Tilltalsnamn: textfält, label "Vad vill du bli kallad?".
   - Pronomen: `<select>` med alternativen *inget angivet* (tomt) / hon / han /
     hen, label "Vilket pronomen ska vi använda?".
   - "Spara"-knapp. Inline-besked (lyckat/fel) i panelen.
2. **Kontoinställningar** (var "Inloggad som", eyebrow "Kontoinställningar")
   - E-post, skrivskyddad (som idag).
   - Lösenordsbyte: underformulär med tre fält — nuvarande lösenord, nytt
     lösenord, bekräfta nytt lösenord. Inline-besked.
   - Utloggningsknapp (som idag).
3. **Samtycke** (oförändrad logik) plus en länk "Läs integritetspolicyn →"
   till den nya policysidan. Länken visas i alla samtyckestillstånd (aktivt,
   behöver förnyas, återkallat, inget), längst ned i panelen.
4. **Radera konto** (oförändrad).

## Ny route: läsbar integritetspolicy

`src/routes/integritetspolicy/+page.svelte` — skrivskyddad sida som renderar
den befintliga `ConsentText`-komponenten (`$lib/components/ConsentText.svelte`)
i ett lugnt, centrerat kort med en rubrik och en tillbaka-länk. Ingen
kryssruta, ingen action.

Sidan ligger **utanför** `(app)`-gruppen så att den inte fångas av
auth-guarden i `hooks.server.ts` (som skyddar `/oversatt`, `/arkiv`, `/chatt`,
`/konto`). Policyn ska kunna läsas av vem som helst, även utloggad, och kan
senare länkas från `/auth` och registreringen.

## Serverlogik

### `load` (konto/+page.server.ts)

Hämtar utöver dagens fält även `display_name` och `pronoun` från `profiles`
för den inloggade användaren (RLS filtrerar implicit). Vid läsfel/avsaknad:
behandla som tomma värden, logga felmetadata (ingen hälsotext), exponera tomt i
UI.

### Action `updateProfile`

- Autentisera (`safeGetSession`), annars `fail(401)`.
- Läs `display_name` (trimma, tak ~80 tecken) och `pronoun`.
- Validera `pronoun ∈ {'', 'hon', 'han', 'hen'}`; annars `fail(400)`.
- Uppdatera `profiles` med samma nollrads-skydd som `recordConsent`:
  `.update({...}).eq('user_id', userId).select('user_id')` och kräv att exakt
  en rad ändrades; en tyst nollradsuppdatering får inte passera.
- Tomt namn tillåts (sparas som `null` eller tom sträng — välj `null` för tomt
  så att "inget namn" är entydigt).
- Returnera `{ ok: 'profileSaved' }`; vid DB-fel `fail(500)` med fältfel
  `profileError`.

### Action `changePassword`

- Autentisera, annars `fail(401)`.
- Läs `currentPassword`, `newPassword`, `confirmPassword`.
- Validera: `newPassword.length >= 8` (matchar registreringen) och
  `newPassword === confirmPassword`; annars `fail(400)` med `passwordError`.
- **Verifiera nuvarande lösenord** genom `signInWithPassword({ email,
  password: currentPassword })` på den request-scopade klienten. Fel →
  `fail(400, { passwordError: 'Nuvarande lösenord stämmer inte.' })` (vagt nog,
  avslöja inget extra).
- Vid korrekt nuvarande lösenord: `auth.updateUser({ password: newPassword })`.
  Fel → `fail(500)`. Lyckat → `{ ok: 'passwordChanged' }`.
- Lösenord loggas aldrig.

## Formulärfeedback

Varje panel visar sitt eget besked inline (profilpanelen:
`profileSaved`/`profileError`; kontopanelen: `passwordChanged`/`passwordError`).
Den befintliga top-bannern för samtyckesbesked (`consentRenewed`/
`consentWithdrawn`) behålls. Eftersom `form`-propen delas mellan actions ska
varje panel bara visa beskeden som hör till dess egen action.

## Medvetet utanför scope

- **AI-prompterna rörs inte.** Namn/pronomen matas inte in i `OVERSATT_SYSTEM`
  eller `chattSystem(kontext)` i denna ändring; det påverkar prompt-invarianter
  och är en separat uppföljning. Vi lagrar fälten nu men använder dem inte i
  AI:n ännu (vi samlar alltså data vi ännu inte använder — noteras).
- **OAuth-användare (Google) utan lösenord** får "Nuvarande lösenord stämmer
  inte." om de försöker byta lösenord. Ingen OAuth-medveten gren byggs nu.

## Filer som berörs

- `supabase/schema.sql` — lägg `pronoun text` i `profiles`.
- `supabase/migrations/0001_add_profile_pronoun.sql` — ny, `ALTER`-sats.
- `src/routes/(app)/konto/+page.server.ts` — `load` utökas; `updateProfile`
  och `changePassword` läggs till.
- `src/routes/(app)/konto/+page.svelte` — ny profilpanel, ombyggd
  kontopanel, policylänk i samtyckespanelen.
- `src/routes/integritetspolicy/+page.svelte` — ny läsbar policysida.

## Verifiering

- `updateProfile`: sparar namn och pronomen; ogiltigt pronomen avvisas; tomt
  namn tillåts; nollradsuppdatering ger fel, inte tyst OK.
- `changePassword`: fel nuvarande lösenord avvisas; för kort/ej matchande nytt
  lösenord avvisas; lyckat byte fungerar och sessionen består.
- `/integritetspolicy` är åtkomlig utloggad och renderar `ConsentText`.
- Inga lösenord eller hälsotext i loggar.
