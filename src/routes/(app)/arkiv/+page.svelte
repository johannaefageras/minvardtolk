<script lang="ts">
  // Arkivet – sparade översättningar i det lugna registret. Listan visar titel
  // och datum; klick öppnar hela texten. Radering är direkt men kräver en knapp
  // per rad (ingen massradering).
  import { enhance } from '$app/forms';
  import type { ActionData, PageData } from './$types';

  let { data, form }: { data: PageData; form: ActionData } = $props();

  function formatDate(iso: string): string {
    try {
      return new Intl.DateTimeFormat('sv-SE', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  }
</script>

<svelte:head>
  <title>Arkiv – Vårdtolken</title>
</svelte:head>

<div class="wrap">
  <header class="head">
    <p class="eyebrow">Vårdtolken</p>
    <h1>Ditt arkiv</h1>
    <p class="lead">Översättningar du har valt att spara. De ligger bara hos dig.</p>
  </header>

  {#if form && 'deleteError' in form && form.deleteError}
    <p class="panel error" role="alert">{form.deleteError}</p>
  {/if}

  {#if data.translations.length === 0}
    <div class="panel empty">
      <p>Ditt arkiv är tomt.</p>
      <p><a href="/oversatt">Översätt en text</a> och välj att spara den, så dyker den upp här.</p>
    </div>
  {:else}
    <ul class="list">
      {#each data.translations as t (t.id)}
        <li class="row">
          <a class="row-main" href="/arkiv/{t.id}">
            <span class="row-title">{t.title}</span>
            <span class="ref row-date">{formatDate(t.created_at)}</span>
          </a>
          <form method="POST" action="?/delete" use:enhance>
            <input type="hidden" name="id" value={t.id} />
            <button class="del" type="submit" aria-label="Radera översättning">Radera</button>
          </form>
        </li>
      {/each}
    </ul>
  {/if}

  <p class="back"><a href="/oversatt">← Ny översättning</a></p>
</div>

<style>
  .wrap {
    max-width: 46rem;
    margin: 0 auto;
    padding: var(--space-6) var(--space-4);
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
  .head h1 {
    font-size: clamp(1.5rem, 3vw, 1.875rem);
    margin-bottom: var(--space-3);
  }
  /* Samma lugna huvud som översättningsvyn: h1 nedtonad från den globala
     redaktionella skalan, ingressen krympt till en nätt andningsmarginal. */
  .head .lead { font-size: 1.125rem; margin-bottom: var(--space-1); }

  .panel {
    background: var(--surface);
    border: 1px solid var(--hairline);
    border-radius: var(--radius);
    box-shadow: var(--shadow-sm);
    padding: var(--space-4) var(--space-5);
  }
  .empty p { color: var(--muted); }
  .empty p:first-child { color: var(--ink); font-size: var(--size-lead); }

  .error { background: var(--error-soft); border-color: var(--error); color: var(--error); font-size: var(--size-small); }

  .list { list-style: none; margin: 0; padding: 0; }
  .row {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-3) 0;
    border-bottom: 1px dotted var(--hairline);
  }
  .row-main {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 2px;
    text-decoration: none;
    color: inherit;
    min-width: 0;
  }
  .row-main:hover .row-title { color: var(--accent-ink); }
  .row-title {
    font-family: var(--font-text);
    font-size: var(--size-body);
    color: var(--ink);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .row-date { color: var(--muted); }

  .del {
    border: 0;
    background: transparent;
    font-family: var(--font-label);
    font-weight: var(--text-medium);
    font-size: var(--size-label);
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--muted);
    cursor: pointer;
    flex-shrink: 0;
    transition: color 0.15s;
  }
  .del:hover { color: var(--error); }

  .back { margin: 0; }
  .back a {
    font-family: var(--font-label);
    font-size: var(--size-label);
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  @media (max-width: 560px) {
    .wrap { padding: var(--space-5) var(--space-3); }
    .panel { padding: var(--space-3); }
  }
</style>
