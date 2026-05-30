<script lang="ts">
  // Detaljvy för en sparad översättning. Visar förklaringen, och originaltexten
  // bara om användaren valde att spara den. Samma lugna register som svaret.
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
  <title>{data.translation.title} – Vårdtolken</title>
</svelte:head>

<div class="wrap">
  <p class="back"><a href="/arkiv">← Tillbaka till arkivet</a></p>

  <article class="panel">
    <div class="topbar">
      <span class="ref">Sparad förklaring</span>
      <span class="ref">{formatDate(data.translation.created_at)}</span>
    </div>

    <div class="answer-body">{data.translation.translated_text}</div>

    {#if data.translation.original_text}
      <details class="original">
        <summary class="eyebrow">Originaltext</summary>
        <div class="original-body">{data.translation.original_text}</div>
      </details>
    {/if}

    <div class="footer">
      <span class="ref">Vårdtolken förklarar språk, inte värden</span>
      {#if form && 'deleteError' in form && form.deleteError}
        <span class="inline-error" role="alert">{form.deleteError}</span>
      {/if}
      <form method="POST" action="?/delete" use:enhance>
        <button class="del" type="submit">Radera</button>
      </form>
    </div>
  </article>
</div>

<style>
  .wrap {
    max-width: 44rem;
    margin: 0 auto;
    padding: var(--space-5) var(--space-4) var(--space-6);
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }
  .back { margin: 0; }
  .back a {
    font-family: var(--font-label);
    font-size: var(--size-label);
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .panel {
    background: var(--surface);
    border: 1px solid var(--hairline);
    border-radius: var(--radius);
    box-shadow: var(--shadow-sm);
    padding: var(--space-4) var(--space-5) var(--space-3);
  }

  .topbar {
    display: flex;
    justify-content: space-between;
    border-bottom: 1px solid var(--hairline-ink);
    padding-bottom: var(--space-1);
    margin-bottom: var(--space-4);
  }

  .answer-body {
    font-family: var(--font-text);
    font-size: var(--size-body);
    line-height: var(--leading-body);
    color: var(--text);
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }

  .original {
    margin-top: var(--space-4);
    border-top: 1px solid var(--hairline);
    padding-top: var(--space-3);
  }
  .original summary {
    cursor: pointer;
    display: inline-block;
    margin-bottom: var(--space-2);
  }
  .original-body {
    font-family: var(--font-text);
    font-size: var(--size-small);
    line-height: 1.6;
    color: var(--muted);
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }

  .footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    border-top: 1px solid var(--hairline);
    margin-top: var(--space-4);
    padding-top: var(--space-3);
  }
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
    transition: color 0.15s;
  }
  .del:hover { color: var(--error); }
  .inline-error { color: var(--error); font-size: var(--size-small); }
</style>
