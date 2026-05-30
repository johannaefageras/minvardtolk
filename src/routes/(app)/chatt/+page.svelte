<script lang="ts">
  // Konversationslistan – samma lugna register som arkivet.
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
  <title>Chatt – Vårdtolken</title>
</svelte:head>

<div class="wrap">
  <header class="head">
    <p class="eyebrow">Vårdtolken</p>
    <h1>Dina samtal</h1>
    <p class="lead">
      Prata om en eller flera av dina sparade översättningar. Vårdtolken förklarar och
      resonerar – men bedömer aldrig dina värden.
    </p>
  </header>

  {#if form && 'deleteError' in form && form.deleteError}
    <p class="panel error" role="alert">{form.deleteError}</p>
  {/if}

  <form method="POST" action="?/create" use:enhance>
    <button class="new" type="submit">+ Nytt samtal</button>
  </form>

  {#if data.sessions.length === 0}
    <div class="panel empty">
      <p>Du har inga samtal än.</p>
      <p>Starta ett nytt samtal och välj vilka översättningar du vill prata om.</p>
    </div>
  {:else}
    <ul class="list">
      {#each data.sessions as s (s.id)}
        <li class="row">
          <a class="row-main" href="/chatt/{s.id}">
            <span class="row-title">{s.title ?? 'Nytt samtal'}</span>
            <span class="ref row-date">{formatDate(s.updated_at)}</span>
          </a>
          <form method="POST" action="?/delete" use:enhance>
            <input type="hidden" name="id" value={s.id} />
            <button class="del" type="submit" aria-label="Radera samtal">Radera</button>
          </form>
        </li>
      {/each}
    </ul>
  {/if}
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
     redaktionella skalan. Här följs ingressen av en knapp, inte en composer –
     ingen extra bottenmarginal, så avståndet över och under knappen blir jämnt
     (bara wrap-gapet). */
  .head .lead { font-size: 1.125rem; margin-bottom: 0; }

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

  .new {
    align-self: flex-start;
    border: 1px solid transparent;
    background: var(--accent);
    color: var(--on-accent);
    font-family: var(--font-label);
    font-weight: var(--text-medium);
    font-size: var(--size-label);
    letter-spacing: 0.06em;
    text-transform: uppercase;
    padding: 0.6rem 1.2rem;
    border-radius: var(--radius-sm);
    cursor: pointer;
    transition: background 0.15s;
  }
  .new:hover { background: var(--accent-strong); }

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
</style>
