<script lang="ts">
  // Delad informationstext för samtycke. Visas både vid e-postregistrering och
  // på den separata samtyckessidan (dit t.ex. Google-inloggade utan samtycke
  // lotsas). Att den bor på ETT ställe gör att de två flödena inte kan glida
  // isär – samtycket ska vila på exakt samma information oavsett inloggningssätt.
  // Endast informationen finns här; kryssrutan bor i respektive formulär.
</script>

<p class="eyebrow consent-title">Innan du börjar använda Vårdtolken</p>
<p class="consent-p">
  Vårdtolken hjälper dig att förstå medicinskt språk – journaltext, provsvar och liknande.
  För att kunna göra det behöver appen behandla det du klistrar in. Eftersom sådan text kan
  innehålla uppgifter om din hälsa, som är särskilt skyddade, vill vi att du förstår och
  godkänner följande:
</p>
<ul class="consent-list">
  <li>
    Den text du klistrar in skickas till en AI-tjänst (Anthropic) som översätter den.
    AI-tjänsten behandlar texten på servrar i USA. Överföringen skyddas av EU-godkända
    standardavtalsklausuler, och tjänsten sparar inte din text efter att svaret levererats.
  </li>
  <li>
    Det du själv väljer att spara i ditt arkiv lagras i en databas inom EU. Du kan radera
    enskilda översättningar, hela ditt arkiv och hela ditt konto när du vill.
  </li>
  <li>
    Vårdtolken är inte vård, ställer inga diagnoser och ger inga medicinska råd. Vid frågor
    om vad något betyder för din hälsa, vänd dig till din vårdgivare.
  </li>
  <li>
    Du kan när som helst återkalla ditt samtycke. Då kan appen inte längre behandla ny text,
    och du kan välja att radera det du sparat.
  </li>
</ul>

<style>
  .consent-title { display: block; margin: 0 0 var(--space-2); color: var(--ink); }
  .consent-p { margin: 0 0 var(--space-2); max-width: none; }
  .consent-list { margin: 0 0 var(--space-3); padding-left: 1.1rem; }
  .consent-list li { margin-bottom: var(--space-1); }
</style>
