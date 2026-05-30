# Samtycke & integritet – Vårdtolken

> ⚠️ **VIKTIGT – läs detta först.** Dokumentet är ett genomarbetat **utkast**, inte
> färdig juridik. Vårdtolken behandlar andras hälsouppgifter (känsliga personuppgifter,
> särskild kategori enligt GDPR art. 9) och för dem till USA via Anthropics API. Innan
> appen öppnas för riktiga användare ska den här texten och integritetspolicyn granskas
> av någon med svensk dataskyddskompetens. Ett samtycke som inte håller juridiskt är värre
> än inget, eftersom du då tror dig ha en rättslig grund du saknar. Utkastet sparar dig
> tid – det ersätter inte granskningen.

---

## Förutsättningar detta utkast bygger på

- **AI-leverantör:** Anthropic. Data behandlas i USA, överföring vilar på
  standardavtalsklausuler (SCC). DPA + ZDR ska vara aktiverade i Anthropic Console.
- **Egen lagring:** Supabase i EU-region (Frankfurt).
- **Användare:** öppen registrering – vem som helst kan skapa konto.
- **Rättslig grund för hälsodata:** uttryckligt samtycke (GDPR art. 9.2 a).

Den öppna registreringen är skälet till att informationen måste vara extra tydlig: du kan
inte förutsätta att användaren förstår vad som händer med datan, så texten måste säga det
rakt ut, på begriplig svenska.

---

## A. Samtyckestext (vid registrering)

Visas vid kontoskapande, med en **obockad** kryssruta. Kontot kan inte slutföras utan att
rutan aktivt bockas i. Texten ska vara läsbar _innan_ man samtycker – inte gömd bakom en
länk.

> **Innan du börjar använda Vårdtolken**
>
> Vårdtolken hjälper dig att förstå medicinskt språk – journaltext, provsvar och liknande.
> För att kunna göra det behöver appen behandla det du klistrar in. Eftersom sådan text kan
> innehålla uppgifter om din hälsa, som är särskilt skyddade, vill vi att du förstår och
> godkänner följande innan du börjar:
>
> - Den text du klistrar in skickas till en AI-tjänst (Anthropic) som översätter den. **AI-tjänsten behandlar texten på servrar i USA.** Överföringen skyddas av EU-godkända standardavtalsklausuler, och tjänsten sparar inte din text efter att svaret levererats.
> - Det du själv väljer att spara i ditt arkiv lagras i en databas inom EU. Du kan radera enskilda översättningar, hela ditt arkiv och hela ditt konto när du vill.
> - Vårdtolken hjälper dig att förstå språk. Den är inte vård, ställer inga diagnoser och ger inga medicinska råd. Vid frågor om vad något betyder för din hälsa, vänd dig till din vårdgivare.
> - Du kan när som helst återkalla ditt samtycke. Då kan appen inte längre behandla ny text, och du kan välja att radera det du sparat.
>
> ☐ **Jag har läst informationen ovan och samtycker till att Vårdtolken behandlar den text jag matar in, inklusive eventuella hälsouppgifter, på det sätt som beskrivs här och i [integritetspolicyn].**

Tekniskt: när rutan bockas och kontot skapas, sätt `consent_given_at = now()` och
`consent_policy_version` till den aktuella policyversionen.

---

## B. Integritetspolicy (utkast)

Längre och mer formell. Nås från registrering, inställningar och sidfot. Versionsnumret är
viktigt – det är det du sparar i `consent_policy_version`, så att du i efterhand kan veta
vilken text varje användare faktiskt godkände.

### Integritetspolicy för Vårdtolken

**Version 1.0 (utkast – ej granskad)**

**Vad Vårdtolken gör**
Vårdtolken är en tjänst som översätter medicinskt fackspråk till begriplig vardagssvenska.
Du klistrar in text, tjänsten förklarar den, och du kan välja att spara förklaringen i ett
personligt arkiv och diskutera den i en chattfunktion.

**Personuppgiftsansvarig**
[Ditt namn / din verksamhet] är personuppgiftsansvarig för behandlingen. Kontakt:
[e-postadress].

**Vilka uppgifter behandlas**

- Kontouppgifter: din e-postadress (för inloggning).
- Text du matar in: kan innehålla hälsouppgifter. Behandlas för att kunna översättas.
- Det du sparar: översättningar och, om du väljer det, originaltext samt chattkonversationer.

**Rättslig grund**
Behandlingen av hälsouppgifter sker med stöd av ditt uttryckliga samtycke (artikel 9.2 a i
dataskyddsförordningen). Du kan återkalla samtycket när som helst.

**Hur texten behandlas av AI-tjänsten**
För att översätta texten skickas den till Anthropic, som tillhandahåller AI-modellen.
Anthropic behandlar texten på servrar i USA i egenskap av personuppgiftsbiträde, enligt ett
personuppgiftsbiträdesavtal. Överföringen till USA skyddas av EU-kommissionens
standardavtalsklausuler. Anthropic använder inte texten för att träna sina modeller och
sparar den inte efter att svaret levererats.

**Var dina sparade uppgifter lagras**
Det du sparar i appen lagras i en databas som drivs av Supabase inom EU (Frankfurt).

**Hur länge uppgifter sparas**
Sparade uppgifter ligger kvar tills du raderar dem. Du kan radera enskilda översättningar,
chattkonversationer, hela ditt arkiv eller hela ditt konto. När du raderar ditt konto tas
alla dina uppgifter bort.

**Dina rättigheter**
Du har rätt att få tillgång till, rätta och radera dina uppgifter, att invända mot och
begränsa behandling, samt att få ut dina uppgifter (dataportabilitet). Du har också rätt att
lämna klagomål till Integritetsskyddsmyndigheten (IMY).

**Viktigt om tjänstens gränser**
Vårdtolken är inte hälso- och sjukvård. Den ställer inga diagnoser, ger inga medicinska råd
och ersätter inte kontakt med vården. Vid frågor om din hälsa, vänd dig alltid till din
vårdgivare. Vid akut fara, ring 112.

**Ändringar i denna policy**
Om policyn ändras väsentligt informeras du och kan behöva lämna förnyat samtycke.

---

## Punkter granskaren särskilt bör titta på

Ta med den här listan till den som granskar – det gör granskningen snabbare och billigare:

1. **Är uttryckligt samtycke rätt grund, eller bör något annat övervägas?** Särskilt med
   tanke på öppen registrering och att tjänsten riktar sig till privatpersoner.
2. **Är USA-överföringen tillräckligt täckt** av SCC + Anthropics DPA för just hälsodata,
   eller krävs en konsekvensbedömning (DPIA)?
3. **Behövs en DPIA** (data protection impact assessment)? Storskalig behandling av känsliga
   uppgifter kan kräva det.
4. **Formuleringen av återkallelse** – är det tekniskt och juridiskt korrekt beskrivet vad
   som händer med redan sparad data när samtycke dras tillbaka?
5. **Barn och tredje part:** vad gäller om någon klistrar in en annan persons journal (t.ex.
   sitt barns)? Öppen registrering gör det här till en reell fråga.
6. **Personuppgiftsansvarig som privatperson** – konsekvenser av att stå som ansvarig.
