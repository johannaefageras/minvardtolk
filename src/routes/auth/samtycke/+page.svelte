<script lang="ts">
  // Samtyckessteget. Visar samma information som registreringen via den delade
  // ConsentText-komponenten, så att samtycket vilar på exakt samma underlag
  // oavsett om man kom in via e-post eller Google.
  import { enhance } from '$app/forms';
  import ConsentText from '$lib/components/ConsentText.svelte';
  import type { ActionData, PageData } from './$types';

  let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<svelte:head>
  <title>Samtycke – Vårdtolken</title>
</svelte:head>

<main class="wrap">
  <section class="card">
    <header class="head">
      <h1>Ett sista steg</h1>
      <p class="lead head-lead">
        {#if data.renewal}
          Integritetspolicyn har uppdaterats. Läs igenom och godkänn den nya versionen för
          att fortsätta.
        {:else}
          Du är inloggad som {data.email}. Innan Vårdtolken kan behandla din text behöver du
          godkänna hur det går till.
        {/if}
      </p>
    </header>
    <hr class="rule rule--hair" />

    {#if form?.error}
      <p class="error" role="alert">{form.error}</p>
    {/if}

    <div class="consent">
      <ConsentText />
    </div>

    <form method="POST" use:enhance>
      <label class="check">
        <input type="checkbox" name="consent" />
        <span>
          Jag har läst informationen ovan och samtycker till att Vårdtolken behandlar den
          text jag matar in, inklusive eventuella hälsouppgifter, på det sätt som beskrivs
          här och i integritetspolicyn.
        </span>
      </label>

      <button type="submit" class="submit">Godkänn och fortsätt</button>
    </form>
  </section>
</main>

<style>
  .wrap {
    min-height: 100dvh;
    display: grid;
    place-items: center;
    padding: var(--space-5) var(--space-3);
  }
  .card {
    width: 100%;
    max-width: 36rem;
    background: var(--surface);
    border: 1px solid var(--hairline);
    border-radius: var(--radius);
    padding: var(--space-5) var(--space-5) var(--space-4);
    box-shadow: var(--shadow);
  }
  .head { text-align: center; }
  .head h1 {
    margin: 0;
    font-family: var(--font-display);
    font-weight: var(--text-medium);
    font-size: clamp(1.9rem, 5vw, 2.4rem);
    color: var(--ink);
  }
  .head-lead { margin: var(--space-2) auto 0; max-width: none; color: var(--muted); }
  .rule--hair { margin: var(--space-4) 0; }

  .consent {
    border: 1px solid var(--hairline);
    background: var(--surface-2);
    border-radius: var(--radius-sm);
    padding: var(--space-4);
    font-family: var(--font-text);
    font-size: var(--size-small);
    color: var(--text);
    line-height: 1.6;
    margin-bottom: var(--space-4);
  }

  form { display: flex; flex-direction: column; gap: var(--space-4); }
  .check {
    display: flex;
    flex-direction: row;
    align-items: flex-start;
    gap: var(--space-2);
    color: var(--text);
    font-family: var(--font-text);
    font-size: var(--size-small);
    line-height: 1.6;
  }
  .check input { margin-top: 0.2rem; flex-shrink: 0; accent-color: var(--accent-strong); }

  .submit {
    border: 0;
    background: var(--accent);
    color: var(--on-accent);
    font-family: var(--font-label);
    font-weight: var(--text-medium);
    font-size: 0.95rem;
    letter-spacing: 0.04em;
    padding: 0.85rem;
    border-radius: var(--radius-sm);
    cursor: pointer;
    transition: background 0.15s, transform 0.05s;
  }
  .submit:hover { background: var(--accent-strong); }
  .submit:active { transform: translateY(1px); }

  .error {
    background: var(--error-soft);
    color: var(--error);
    border: 1px solid var(--error);
    border-radius: var(--radius-sm);
    padding: 0.65rem 0.85rem;
    margin: 0 0 var(--space-3);
    font-size: var(--size-small);
  }
</style>
