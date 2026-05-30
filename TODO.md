# TODO's

## Auth & konto

1. Logga ut-funktion (action eller endpoint som kör supabase.auth.signOut()).
2. /konto-routen: visa profil, ändra visningsnamn, ändra lösenord.
3. Återkalla samtycke i /konto (anropa withdrawConsent).
4. Radera enskild översättning (knapp i arkivet).
5. Radera hela arkivet / all data.
6. Radera konto — kräver service-role-klient server-side (den har vi inte byggt än) som anropar Supabase Admin deleteUser.
7. Hantering av "samtycke saknas/återkallat" i UI: om requireConsent ger 403, visa en sida/dialog som låter användaren samtycka på nytt.
8. Lösenordsåterställning (glömt lösenord-flöde).

## Översättning

1. oversatt/+page.svelte — inklistringsruta, "Översätt"-knapp, strömnings-läsare mot endpointen.
2. "Spara till arkiv"-steg: separat endpoint (api/arkiv eller server action) som sparar översättning + valbart original + autogenererad titel.
3. Logik för autotitel (datum + början av översättningen).
4. Val i UI: "spara även originaltexten?" (per post, enligt dataminimering).
5. Hantera avhugget svar (stop_reason/max_tokens-taket) — visa om svaret klipptes.

## Arkiv

1. arkiv/+page.svelte — lista användarens översättningar, nyast först.
2. arkiv/+page.server.ts — load som hämtar listan.
3. arkiv/[id]/+page.svelte — enskild översättning (original + tolkning).
4. arkiv/[id]/+page.server.ts — load för en post.

## Chatt

1. api/chatt/+server.ts — strömmande endpoint, samtyckesgrind, bygger {{KONTEXT}} från ibockade översättningar (filtrerat på auth.uid()).
2. Logik för att skapa/återanvända en chat_session och spara meddelanden (chat_messages).
3. Logik för kopplingstabellen (chat_session_translations) — vilka översättningar som är valda.
4. chatt/+page.svelte — chattgränssnitt, meddelandebubblor, strömmande svar.
5. chatt/+page.server.ts — load som hämtar arkivet (för kontextval) + ev. tidigare sessioner.
6. UI för att bocka i vilka översättningar som ska vara kontext.
7. Lista/växla mellan tidigare chattsessioner.
8. Rensa en chattsession (radera).
9. Gräns för antal/längd på ibockade översättningar (kontextfönster).

## Sidor & navigation

1. +page.svelte — landningssida/intro.
2. Nav.svelte — navigation mellan översätt/arkiv/chatt/konto + utloggning.
3. /integritet — integritetspolicy-sida (innehållet finns i din markdown).
4. Disclaimer-komponent synlig nära översättnings- och chattytan ("inte vård, ersätter inte vårdkontakt").
5. Felsida (+error.svelte) — vänlig hantering av 403/401/500.
6. Komponenter som filträdet förutsåg men inte är byggda: TranslationCard.svelte, ChatBubble.svelte.

## Server/infrastruktur

1. Service-role-Supabase-klient server-side (för kontoradering) — separat fil, service-role-nyckeln i .env.
2. .env-fil med ANTHROPIC_API_KEY, PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY.
3. types.ts — delade typer (Translation, ChatMessage, ChatSession).
4. Projektscaffold som faktiskt inte finns än: package.json, svelte.config.js, tsconfig.json, vite.config.ts, installerade beroenden (@supabase/ssr, @supabase/supabase-js, @anthropic-ai/sdk).
5. Köra schema.sql mot en Supabase-instans i EU-region (Frankfurt).
6. Eventuellt strukturera om schema.sql till en CLI-migration (vi sköt upp det).

## Säkerhet & juridik (det som gör det till ett "riktigt" projekt)

1. Aktivera DPA + ZDR i Anthropic Console.
2. Juridisk granskning av samtyckestext + integritetspolicy (svensk dataskyddskompetens).
3. Bedöma om DPIA (konsekvensbedömning) krävs.
4. Hantera frågan om tredje parts data (någon klistrar in annans/barns journal).
5. Rutin för personuppgiftsincident (anmälan till IMY inom 72h).
6. Bestämma vem som står som personuppgiftsansvarig.
7. ~~Rate limiting / missbruksskydd på AI-endpointerna (kostnad + säkerhet).~~
   KLART per användare (`src/lib/server/rate-limit.ts`, enhetstestad). OBS: i
   minnet → gäller per instans. Byt till delat lager (Redis/Postgres) före
   horisontell skalning.

## Test & kvalitet

1. Köra prompternas testfall (de vi listade i båda promptdokumenten).
   Regressionssvit byggd: `npm run test:prompts` (evals/prompts/, kör de riktiga
   prompterna mot fallen och bedömer invarianterna med en domarmodell). Hoppas
   över utan riktig nyckel. KVAR: köra den skarpt med en `sk-ant-`-nyckel och
   spara resultaten – särskilt provsvarsgränsen och krislotsningen (1177/112),
   som dessutom bör granskas av någon med vårdbakgrund.
2. Testa RLS-policyerna på riktigt — verifiera att ingen kan nå annans data.
3. Testa hela samtyckesgrinden (att 403 verkligen blockerar behandling).
4. Testa kaskadradering (att kontoradering tar bort allt).

## Deployment

1. Hosting-val (Render) + sätta miljövariabler i prod.
2. Domän + HTTPS (https://minvardtolk.se).
3. Verifiera att inga hemliga nycklar läcker till klientbundeln.
