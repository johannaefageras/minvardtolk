<script lang="ts">
  // Designöversikt – inte en produktvy. Visar typsnitt och palett i appens två
  // register (redaktionellt + lugnt) så att fonter och färger kan bedömas ihop
  // innan de tas in i riktiga vyer. Nås på /preview, kräver ej inloggning.

  type Swatch = { name: string; hex: string; role: string; note?: string };

  const paper: Swatch[] = [
    { name: '--bg', hex: '#e7e3d8', role: 'appbakgrund' },
    { name: '--surface', hex: '#f4f1e9', role: 'paneler' },
    { name: '--surface-2', hex: '#efece4', role: 'nedsänkt yta' },
    { name: '--hairline', hex: '#ddd7c9', role: 'tunna linjer' }
  ];
  const ink: Swatch[] = [
    { name: '--ink', hex: '#1f1d18', role: 'rubriker', note: 'AAA' },
    { name: '--text', hex: '#2a2823', role: 'brödtext', note: 'AAA' },
    { name: '--muted', hex: '#8d887b', role: 'eyebrows', note: 'stora storlekar' },
    { name: '--faint', hex: '#b3ab97', role: 'platshållare', note: 'ej text' }
  ];
  const terra: Swatch[] = [
    { name: '--accent', hex: '#de8466', role: 'fyllning/dekor', note: 'ej liten text' },
    { name: '--accent-strong', hex: '#b86c50', role: 'kant/hover', note: 'ej liten text' },
    { name: '--accent-ink', hex: '#af5d43', role: 'accent-text/länk', note: 'AA mot papper' }
  ];
  const copper: Swatch[] = [
    { name: '--calm', hex: '#a9714a', role: 'lugnt läge', note: 'ej liten text' },
    { name: '--calm-ink', hex: '#7c4a2b', role: 'koppar-text', note: 'AA mot papper' }
  ];

  const groups: [string, Swatch[]][] = [
    ['Papper', paper],
    ['Bläck', ink],
    ['Terrakotta · värme', terra],
    ['Koppar · trygghet', copper]
  ];
</script>

<svelte:head>
  <title>Vårdtolken – designöversikt</title>
</svelte:head>

<div class="wrap">
  <header class="intro">
    <p class="eyebrow">Designöversikt</p>
    <h1>Typsnitt &amp; palett</h1>
    <p class="lead">
      Samma system i två register. Det <em>redaktionella</em> bär hem och tomma
      vyer; det <em>lugna</em> bär översättningssvar och chatt – där riktig
      vårdtext och oroliga läsare finns.
    </p>
  </header>

  <!-- ================= PALETT ================= -->
  <section>
    <p class="eyebrow section-label">Palett</p>
    <div class="swatch-grid">
      {#each groups as [title, set]}
        <div class="swatch-group">
          <p class="ref">{title}</p>
          {#each set as c}
            <div class="swatch">
              <span class="chip" style="background: {c.hex}"></span>
              <span class="chip-meta">
                <span class="chip-hex">{c.hex}</span>
                <span class="chip-role">{c.role}</span>
              </span>
              {#if c.note}<span class="chip-note">{c.note}</span>{/if}
            </div>
          {/each}
        </div>
      {/each}
    </div>
  </section>

  <hr class="rule" />

  <!-- ================= TYPOGRAFI ================= -->
  <section>
    <p class="eyebrow section-label">Typografi</p>
    <div class="specimen">
      <div class="spec-row">
        <span class="ref spec-tag">Edict Display · 500</span>
        <span class="spec-display">Vårdtolken</span>
      </div>
      <div class="spec-row">
        <span class="ref spec-tag">Display · kursiv 400</span>
        <span class="spec-display-it">Vad vill du förstå?</span>
      </div>
      <div class="spec-row">
        <span class="ref spec-tag">Rubrik H2 · 500</span>
        <h2 style="margin:0">Din journaltext, i klarspråk</h2>
      </div>
      <div class="spec-row">
        <span class="ref spec-tag">Ingress · Edict Text 350</span>
        <p class="lead" style="margin:0">
          En lugn förklaring av orden – aldrig en bedömning av dina värden.
        </p>
      </div>
      <div class="spec-row">
        <span class="ref spec-tag">Brödtext · Edict Text 400</span>
        <p style="margin:0">
          Vårdtolken byter ut fackord mot vardaglig svenska och förklarar namn
          på läkemedel, undersökningar och mottagningar. Texten är saklig, lugn
          och varm – och säger aldrig om ett enskilt provsvar är högt eller lågt.
        </p>
      </div>
      <div class="spec-row">
        <span class="ref spec-tag">Etikett · GT Pressura 500</span>
        <span class="eyebrow">Innehåll · Arkiv · Konto</span>
      </div>
      <div class="spec-row">
        <span class="ref spec-tag">Referens · Pressura Mono</span>
        <span class="ref">Torsdag 30 maj · Översättning 0001 · 1177</span>
      </div>
    </div>
  </section>

  <hr class="rule" />

  <!-- ================= REDAKTIONELLT REGISTER ================= -->
  <section>
    <p class="eyebrow section-label">Redaktionellt register · hem</p>
    <div class="panel editorial">
      <div class="mast">
        <h1 class="mast-title">Vårdtolken</h1>
        <p class="eyebrow mast-sub">en hjälp att förstå vårdspråk</p>
        <p class="ref mast-line">Torsdag 30 maj · Klarspråk · På dina villkor</p>
      </div>
      <hr class="rule rule--ink" />
      <hr class="rule rule--hair" />
      <div class="ask">
        <p class="ask-lead">Vad vill du förstå?</p>
        <div class="field">
          <span>Klistra in en journalanteckning, ett provsvar eller en remiss…</span>
        </div>
        <p class="ask-note">Texten stannar hos dig. Vårdtolken förklarar – den bedömer inte.</p>
      </div>
    </div>
  </section>

  <hr class="rule" />

  <!-- ================= LUGNT REGISTER ================= -->
  <section>
    <p class="eyebrow section-label">Lugnt register · svar &amp; trygghet</p>
    <div class="two">
      <!-- Översättningssvar -->
      <div class="panel calm-panel">
        <div class="topbar">
          <span class="ref">Vårdtolken</span>
          <span class="ref">Översättning 0001</span>
        </div>
        <p class="eyebrow answer-kicker">Förklaring</p>
        <h3 class="answer-h">Vad orden i din remiss betyder</h3>
        <div class="answer-body">
          <p>
            <strong>Remiss</strong> är en hänvisning från en vårdgivare till en
            annan – till exempel från din vårdcentral till en specialistmottagning.
          </p>
          <p>
            <strong>Palpation</strong> betyder att läkaren känner med händerna på
            en del av kroppen för att undersöka den. <strong>Anamnes</strong> är
            din egen berättelse om besvär och sjukhistoria, så som den skrivits ned.
          </p>
          <p class="answer-guard">
            Texten förklarar vad orden betyder. Den säger inget om vad just dina
            värden innebär – det är något du går igenom med din vårdgivare.
          </p>
        </div>
        <div class="colophon">
          <span class="ref">Spara i arkiv</span>
          <span class="ref">Ställ en fråga →</span>
        </div>
      </div>

      <!-- Trygghetsläge (koppar) -->
      <div class="panel safety-panel">
        <p class="eyebrow safety-label">Lugnt läge</p>
        <p class="safety-h">
          Jag läser att du har det tungt just nu, och jag vill stanna kvar hos dig en stund.
        </p>
        <p class="safety-p">
          Det du känner är på riktigt, och du behöver inte bära det ensam. Det
          finns människor som vill lyssna – utan att döma.
        </p>
        <div class="resources">
          <p class="ref res-h">Hjälp finns här</p>
          <div class="res-row"><span>Vårdguiden</span><span>1177</span></div>
          <div class="res-row"><span>Mind Självmordslinjen</span><span>90101</span></div>
          <div class="res-row"><span>Vid fara – ring</span><span>112</span></div>
        </div>
      </div>
    </div>
  </section>
</div>

<style>
  .wrap {
    max-width: var(--maxw);
    margin: 0 auto;
    padding: var(--space-6) var(--space-4) var(--space-6);
  }

  .intro { margin-bottom: var(--space-6); }
  .intro .lead em {
    font-style: italic;
    color: var(--accent-ink);
  }

  section { margin: var(--space-6) 0; }
  .section-label { display: block; margin-bottom: var(--space-4); }

  /* --- Palett --- */
  .swatch-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: var(--space-5) var(--space-4);
  }
  .swatch-group .ref { display: block; margin-bottom: var(--space-2); color: var(--ink); }
  .swatch {
    display: grid;
    grid-template-columns: 40px 1fr auto;
    align-items: center;
    gap: var(--space-2);
    padding: 6px 0;
    border-bottom: 1px dotted var(--hairline);
  }
  .chip {
    width: 40px; height: 40px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--hairline-ink);
  }
  .chip-meta { display: flex; flex-direction: column; line-height: 1.3; }
  .chip-hex { font-family: var(--font-mono); font-size: 0.8125rem; color: var(--text); }
  .chip-role { font-size: 0.8125rem; color: var(--muted); }
  .chip-note {
    font-family: var(--font-label);
    font-size: 0.625rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--accent-ink);
    text-align: right;
  }

  /* --- Typografi-specimen --- */
  .specimen { display: flex; flex-direction: column; gap: var(--space-4); }
  .spec-row {
    display: grid;
    grid-template-columns: 12rem 1fr;
    gap: var(--space-4);
    align-items: baseline;
  }
  .spec-tag { color: var(--faint); padding-top: 0.4em; }
  .spec-display {
    font-family: var(--font-display);
    font-weight: var(--text-medium);
    font-size: var(--size-display);
    line-height: 0.95;
    color: var(--ink);
  }
  .spec-display-it {
    font-family: var(--font-display);
    font-style: italic;
    font-weight: var(--text-regular);
    font-size: 2rem;
    color: var(--ink);
  }

  /* --- Paneler (gemensamt) --- */
  .panel {
    background: var(--surface);
    border: 1px solid var(--hairline);
    box-shadow: var(--shadow);
    padding: var(--space-5) var(--space-5) var(--space-4);
  }

  /* --- Redaktionellt --- */
  .editorial { padding: var(--space-6) var(--space-5); }
  .mast { text-align: center; }
  .mast-title {
    font-size: var(--size-display);
    font-weight: var(--text-medium);
    letter-spacing: 0.01em;
    margin: 0;
  }
  .mast-sub { display: block; margin-top: var(--space-2); }
  .mast-line { display: block; margin-top: var(--space-2); }
  .ask { text-align: center; margin-top: var(--space-4); }
  .ask-lead {
    font-family: var(--font-display);
    font-style: italic;
    font-weight: var(--text-regular);
    font-size: 1.75rem;
    color: var(--ink);
    margin: 0 auto var(--space-4);
    max-width: none;
  }
  .field {
    max-width: 34rem;
    margin: 0 auto;
    border-bottom: 1.5px solid var(--ink);
    padding-bottom: var(--space-2);
  }
  .field span {
    font-family: var(--font-text);
    font-style: italic;
    color: var(--faint);
  }
  .ask-note { margin: var(--space-4) auto 0; max-width: none; color: var(--muted); font-size: var(--size-small); }

  /* --- Lugnt register --- */
  .two {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-4);
    align-items: start;
  }
  .topbar {
    display: flex;
    justify-content: space-between;
    border-bottom: 1px solid var(--hairline-ink);
    padding-bottom: var(--space-1);
    margin-bottom: var(--space-4);
  }
  .answer-kicker { display: block; margin-bottom: var(--space-1); }
  .answer-h { margin-bottom: var(--space-3); }
  .answer-body p { font-size: var(--size-body); }
  .answer-body strong { font-weight: var(--text-medium); color: var(--ink); }
  .answer-guard {
    color: var(--muted);
    font-style: italic;
    font-size: var(--size-small);
    border-left: 2px solid var(--accent);
    padding-left: var(--space-3);
  }
  .colophon {
    display: flex;
    justify-content: space-between;
    border-top: 1px solid var(--hairline);
    margin-top: var(--space-4);
    padding-top: var(--space-2);
  }

  /* --- Trygghetspanel (koppar) --- */
  .safety-panel { border-color: var(--calm-soft); background: var(--surface); }
  .safety-label { color: var(--calm-ink); display: block; margin-bottom: var(--space-3); }
  .safety-h {
    font-family: var(--font-text);
    font-size: var(--size-lead);
    line-height: 1.5;
    color: var(--ink);
    margin-bottom: var(--space-3);
  }
  .safety-p { color: var(--text); }
  .resources {
    background: var(--surface-2);
    border: 1px solid var(--hairline);
    border-radius: var(--radius-sm);
    padding: var(--space-3) var(--space-4);
    margin-top: var(--space-4);
  }
  .res-h { display: block; margin-bottom: var(--space-2); color: var(--calm-ink); }
  .res-row {
    display: flex;
    justify-content: space-between;
    font-family: var(--font-text);
    font-size: var(--size-small);
    padding: var(--space-1) 0;
    border-bottom: 1px dotted var(--hairline);
  }
  .res-row:last-child { border-bottom: 0; }

  @media (max-width: 820px) {
    .swatch-grid { grid-template-columns: 1fr; }
    .spec-row { grid-template-columns: 1fr; gap: var(--space-1); }
    .two { grid-template-columns: 1fr; }
  }
</style>
