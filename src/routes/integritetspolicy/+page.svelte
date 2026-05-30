<script lang="ts">
  // Läsbar integritetspolicy. Renderar samma ConsentText-komponent som
  // samtyckessteget, men skrivskyddad – ingen kryssruta, ingen action. Ligger
  // utanför (app)-gruppen så att den kan läsas av vem som helst, även utloggad.
  import ConsentText from '$lib/components/ConsentText.svelte';
</script>

<svelte:head>
  <title>Integritetspolicy – Vårdtolken</title>
</svelte:head>

<main class="wrap">
  <article class="card">
    <header class="head">
      <p class="eyebrow">Vårdtolken</p>
      <h1>Integritetspolicy</h1>
    </header>
    <div class="policy">
      <ConsentText />
    </div>
    <p class="back"><a href="/konto">← Till kontot</a></p>
  </article>
</main>

<style>
  .wrap {
    max-width: 46rem;
    margin: 0 auto;
    padding: var(--space-6) var(--space-4);
  }
  .card {
    background: var(--surface);
    border: 1px solid var(--hairline);
    border-radius: var(--radius);
    box-shadow: var(--shadow-sm);
    padding: var(--space-5) var(--space-5) var(--space-4);
  }
  .head h1 {
    font-size: clamp(1.5rem, 3vw, 1.875rem);
    margin-bottom: var(--space-4);
  }
  .policy { margin-bottom: var(--space-4); }
  .back {
    margin: 0;
    font-family: var(--font-label);
    font-size: var(--size-label);
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
</style>
