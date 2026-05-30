# Vårdtolken — SvelteKit-scaffold och relokering av referensfragment

**Datum:** 2026-05-30
**Status:** Godkänd design, redo för implementationsplan
**Omfattning:** Roadmap steg 1 (scaffold + relokering) plus tre namngivna buggfixar.

## Mål

Förvandla planerings- och referensbunten till ett byggbart SvelteKit-projekt:
flytta fragmenten under `reference/` till sina riktiga platser, koppla upp
beroenden och miljöhantering, och rätta tre kända fel i samtyckes- och
registreringsflödet medan filerna flyttas. Resultatet ska typkontrolleras och
byggas rent, och kunna köras skarpt mot en riktig Supabase-instans när
användaren tillhandahåller credentials.

Detta är medvetet en avgränsad första leverans. Skyddade rutter
(`/oversatt`, `/arkiv`, `/chatt`, `/konto`), AI-endpoints och kontoradering
ligger utanför omfattningen.

## Beslut tagna under brainstorming

| Fråga | Beslut |
| --- | --- |
| Omfattning | Scaffold + relokering + de tre kända buggfixarna. |
| E-postbekräftelse | AV under utveckling, men flödet hanterar avsaknad av session utan att studsa till `/auth`. |
| Samtyckeslagring | Skickas som signUp-metadata; DB-triggern skriver samtycket atomiskt vid kontoskapande. |
| Klarkriterium | Bygger nu; körs skarpt när användaren skapar Supabase-projekt och delar credentials. |
| Pakethanterare | npm. |
| Deployment | Render.com → `@sveltejs/adapter-node`. |
| Git | Användaren initierar git själv senare. Implementationen rör inte git. |

## Arkitektur och projektstruktur

Standard SvelteKit + TypeScript (Svelte 5-runor, Vite), Node-adapter för Render.

```
/
├── package.json, svelte.config.js, vite.config.ts, tsconfig.json
├── .env.example          # dokumenterar alla 4 variabler; .env är gitignored
├── .gitignore
├── src/
│   ├── app.html          # genererad av SvelteKit
│   ├── app.css           # från reference/app.css
│   ├── app.d.ts          # från reference/app.d.ts
│   ├── hooks.server.ts   # från reference/hooks.server.ts
│   ├── lib/
│   │   ├── supabase.ts            # webbläsarklient, endast anon-nyckel
│   │   └── server/
│   │       ├── consent.ts         # från reference/docs/legal/consent.ts (+ fix B)
│   │       └── prompts/
│   │           ├── oversattaren.ts
│   │           └── vardtolken.ts
│   └── routes/
│       ├── +layout.server.ts, +layout.svelte
│       ├── +page.svelte           # minimal platshållare, redirect till /auth
│       └── auth/
│           ├── +page.server.ts    # login/register actions (+ fix A, fix C)
│           └── +page.svelte       # login/register-UI
├── supabase/schema.sql            # från reference (+ trigger-edit, fix A)
└── docs/
    ├── legal/samtycke-och-integritet.md
    └── prompts/oversattaren.md, vardtolken.md
```

### Tooling-val

- **`@sveltejs/adapter-node`** — Render kör SvelteKit som en Node-webservice
  (`node build`). `adapter-auto` saknar Render-preset och skulle varna.
  Adaptern läser `PORT`/`HOST` från miljön, vilket Render tillhandahåller.
- **Vitest** — ingen testinfra finns; buggfixarna förtjänar täckning.

Prompterna placeras under `$lib/server/` så att de strukturellt är server-only
och aldrig kan läcka in i klientbundeln.

### Importväg-rättningar vid flytt

Fragmenten använder redan SvelteKit-alias (`$lib`, `$env/static/public`,
`./$types`) som bara löser ut i ett riktigt projekt. Vid flytt:

- `reference/docs/legal/consent.ts` → `$lib/server/consent.ts`
  (matchar redan importen i `+page.server.ts`: `$lib/server/consent`).
- Prompterna → `$lib/server/prompts/`.
- Stale sökvägar i kommentarer och dokumentation uppdateras till de nya
  platserna (t.ex. promptdokumentens omnämnande av `src/lib/server/prompts.ts`).
- Rationale-kommentarerna i varje fil bevaras.

## De tre buggfixarna

### Fix A — Atomiskt samtycke via signUp-metadata + trigger

**Problem:** I dag kör registreringen `signUp()` och därefter `recordConsent()`
sekventiellt utan felhantering. Kontot kan skapas innan samtycket lagras →
föräldralöst konto utan samtycke, och återregistrering misslyckas.

**Lösning:** Gör kontoskapande och samtycke till en operation på DB-nivå.

I `auth/+page.server.ts` `register`, efter att kryssrutan validerats
server-side, skickas samtycket som metadata:

```ts
await locals.supabase.auth.signUp({
  email,
  password,
  options: { data: { consent: 'true', policy_version: CURRENT_POLICY_VERSION } }
});
```

I `schema.sql` läser `handle_new_user` metadatan och skriver profilrad +
samtycke i samma insert:

```sql
insert into public.profiles (user_id, consent_given_at, consent_policy_version)
values (
  new.id,
  case when new.raw_user_meta_data->>'consent' = 'true' then now() end,
  case when new.raw_user_meta_data->>'consent' = 'true'
       then new.raw_user_meta_data->>'policy_version' end
)
on conflict (user_id) do nothing;
```

Det sekventiella `recordConsent()`-anropet **tas bort** ur registreringen.
`recordConsent` finns kvar i `consent.ts` — det behövs fortfarande för
förnyat/återkallat samtycke (framtida `/konto`). Server-side-valideringen av
kryssrutan behålls som försvar på djupet.

**Säkerhet:** samtyckesmetadatan sätts server-side först efter att kryssrutan
validerats — en rå klientskickad consent-flagga litas aldrig på.

### Fix B — Nollradsskydd i `consent.ts`

**Problem:** `recordConsent` och `withdrawConsent` kontrollerar bara `dbError`.
En `update` som inte matchar någon rad ger inget fel — samtycket "sparas" utan
att något skrivs.

**Lösning:** Lägg `.select()` på uppdateringen och kräv exakt en returnerad rad.
Vid noll matchande rader (profil saknas / id-miss) kastas 500 istället för att
tyst lyckas.

### Fix C — E-postbekräftelse-säker redirect

**Problem:** Efter `signUp` görs `redirect(303, '/oversatt')` med antagandet att
användaren auto-loggas in. Om e-postbekräftelse slås på finns ingen session, och
guarden studsar tillbaka till `/auth` utan förklaring.

**Lösning:** Grena på om en session returnerades:

- Session finns (bekräftelse av) → `redirect(303, '/oversatt')` som i dag.
- Ingen session (bekräftelse på) → returnera ett tillstånd som renderar ett
  lugnt "Kolla din e-post för att bekräfta kontot" istället för att studsa.

## Tester (Vitest, fokuserade på denna leverans logik)

- `getConsentStatus` härleder `hasConsent`/`needsRenewal` korrekt över matrisen:
  aldrig givet, givet, återkallat, utdaterad version.
- `requireConsent` kastar 403 vid saknat och vid utdaterat samtycke; passerar
  vid giltigt.
- `recordConsent`/`withdrawConsent` kastar när noll rader påverkas (fix B).

Supabase-klienten mockas — rena logiktester, ingen live-DB.

## Verifiering

**Bygg/typ (utförs i implementationen):**
- `npm run check` (svelte-check) passerar rent.
- `npm run build` (adapter-node) lyckas.
- Sök igenom den byggda klientbundeln och bekräfta att inga
  `ANTHROPIC_API_KEY`/`SERVICE_ROLE`-strängar läckt.

**Skarp körning (kräver användaren — överlämnas som checklista):**
- Skapa Supabase-projekt i EU-region, kör `supabase/schema.sql`, dela
  `PUBLIC_SUPABASE_URL` + anon-nyckel för `.env`.
- Sätt upp Render-webservice (EU-region) med de 4 miljövariablerna,
  build command `npm install && npm run build`, start command `node build`.
- Därefter verifieras: registrering (med/utan samtyckeskryss), inloggning, och
  att profilraden får samtycket ifyllt.

## Explicit utanför omfattningen (senare leveranser)

- Skyddade rutter `/oversatt`, `/arkiv`, `/chatt`, `/konto` och deras UI.
- Service-role-admin-klienten (behövs bara för kontoradering). `.env.example`
  dokumenterar nyckeln, men ingen oanvänd klient skapas.
- Hårdning av förälder/barn-ägarskap i RLS (chattabellerna) — flaggas som nästa
  säkerhetsuppgift, fixas inte här.
- Översättnings-/chatt-endpoints och Anthropic-SDK-koppling.
- `handle_new_user` litar på `raw_user_meta_data` för samtycke. Ett direkt
  anon-key-`signUp` kan själv sätta `consent: 'true'` / godtycklig
  `policy_version` och kringgå kryssrutan. Påverkar bara anroparens egen
  profilrad, så accepterat för denna leverans. Framtida hårdning: låt triggern
  ignorera klientens `policy_version` och/eller verifiera samtycke server-side
  efter signUp. (Noterat i Task 6-granskningen.)

Roten `/` får en minimal platshållare som redirectar till `/auth`; den riktiga
landningssidan är framtida arbete.
