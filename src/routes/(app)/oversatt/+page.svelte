<script lang="ts">
  // Översättningsvyn – appens kärna, i det lugna registret. Klistra in vårdtext,
  // få en strömmad förklaring. Tonen är medvetet stillsam: ingen dramatik kring
  // någons provsvar.
  import { enhance } from '$app/forms';
  import type { ActionData, PageData } from './$types';

  let { data, form }: { data: PageData; form: ActionData } = $props();

  let text = $state('');
  let answer = $state('');
  let status = $state<'idle' | 'streaming' | 'done' | 'error'>('idle');
  let errorMsg = $state('');
  let saveOriginal = $state(false);
  let saved = $state(false);

  const canSubmit = $derived(
    data.canTranslate && text.trim().length > 0 && status !== 'streaming'
  );

  async function translate() {
    if (!canSubmit) return;
    answer = '';
    errorMsg = '';
    saved = false;
    saveOriginal = false;
    status = 'streaming';

    try {
      const res = await fetch('/oversatt/translate', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text })
      });

      if (!res.ok) {
        let msg = 'Något gick fel. Försök igen om en stund.';
        try {
          const j = await res.json();
          if (j?.message) msg = j.message;
        } catch {
          /* behåll standardtexten */
        }
        status = 'error';
        errorMsg = msg;
        return;
      }

      if (!res.body) {
        status = 'error';
        errorMsg = 'Översättningstjänsten svarade inte. Försök igen.';
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        answer += decoder.decode(value, { stream: true });
      }
      answer += decoder.decode();

      if (!answer.trim()) {
        status = 'error';
        errorMsg = 'Översättningstjänsten svarade inte. Försök igen om en stund.';
        return;
      }
      status = 'done';
    } catch {
      status = 'error';
      errorMsg = 'Kunde inte nå tjänsten. Kontrollera din uppkoppling och försök igen.';
    }
  }

  function reset() {
    text = '';
    answer = '';
    status = 'idle';
    errorMsg = '';
    saved = false;
    saveOriginal = false;
  }
</script>

<svelte:head>
  <title>Översätt – Vårdtolken</title>
</svelte:head>

<div class="wrap">
  <header class="head">
    <p class="eyebrow">Vårdtolken</p>
    <h1>Din text, i klarspråk</h1>
    <p class="lead">
      Klistra in en journalanteckning, ett provsvar eller en remiss. Vårdtolken
      förklarar orden – den bedömer aldrig dina värden och ger inga råd.
    </p>
  </header>

  {#if !data.canTranslate}
    <div class="panel notice" role="status">
      <p class="eyebrow notice-label">Samtycke behövs</p>
      <p>
        {#if data.needsRenewal}
          Integritetspolicyn har uppdaterats. Du behöver godkänna den nya versionen
          innan du kan översätta mer text.
        {:else}
          Du behöver godkänna hur Vårdtolken behandlar din text innan du kan använda
          tjänsten.
        {/if}
      </p>
      <p><a href="/auth/samtycke">{data.needsRenewal ? 'Godkänn nya policyn' : 'Lämna samtycke'}</a></p>
    </div>
  {:else}
    <section class="panel input-panel">
      <label class="field-label" for="vardtext">
        <span class="eyebrow">Din text</span>
      </label>
      <textarea
        id="vardtext"
        bind:value={text}
        placeholder="Klistra in texten här…"
        rows="8"
        disabled={status === 'streaming'}
      ></textarea>
      <div class="actions">
        <span class="ref hint">Texten stannar hos dig. Den sparas inte automatiskt.</span>
        <button class="submit" onclick={translate} disabled={!canSubmit}>
          {status === 'streaming' ? 'Översätter…' : 'Översätt'}
        </button>
      </div>
    </section>
  {/if}

  {#if status === 'error'}
    <div class="panel error" role="alert">{errorMsg}</div>
  {/if}

  {#if status === 'streaming' || status === 'done' || answer}
    <section class="panel answer-panel">
      <div class="topbar">
        <span class="ref">Förklaring</span>
        <span class="ref">{status === 'streaming' ? 'skrivs…' : 'klar'}</span>
      </div>
      <div class="answer-body" class:streaming={status === 'streaming'}>{answer}</div>
      {#if status === 'done'}
        <div class="save">
          {#if saved}
            <p class="saved-note" role="status">
              Sparad i ditt arkiv. <a href="/arkiv">Gå till arkivet</a>
            </p>
          {:else}
            <form
              method="POST"
              action="?/save"
              use:enhance={() => {
                return ({ result, update }) => {
                  if (result.type === 'success') saved = true;
                  update({ reset: false });
                };
              }}
            >
              <input type="hidden" name="translated" value={answer} />
              <input type="hidden" name="original" value={text} />
              <label class="opt-in">
                <input type="checkbox" name="saveOriginal" bind:checked={saveOriginal} />
                <span>Spara även min originaltext (annars sparas bara förklaringen)</span>
              </label>
              {#if form && 'saveError' in form && form.saveError}
                <p class="inline-error" role="alert">{form.saveError}</p>
              {/if}
              <div class="save-actions">
                <button class="linklike" type="button" onclick={reset}>Ny text</button>
                <button class="submit submit--sm" type="submit">Spara i arkiv</button>
              </div>
            </form>
          {/if}
        </div>
      {/if}
    </section>
  {/if}
</div>

<style>
  .wrap {
    max-width: 46rem;
    margin: 0 auto;
    padding: var(--space-6) var(--space-4);
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }

  .head { margin-bottom: var(--space-2); }
  .head h1 { margin-bottom: var(--space-3); }

  .panel {
    background: var(--surface);
    border: 1px solid var(--hairline);
    border-radius: var(--radius);
    box-shadow: var(--shadow-sm);
    padding: var(--space-4) var(--space-5);
  }

  /* --- Inmatning --- */
  .field-label { display: block; margin-bottom: var(--space-2); }
  textarea {
    width: 100%;
    resize: vertical;
    font-family: var(--font-text);
    font-size: var(--size-body);
    line-height: 1.6;
    color: var(--ink);
    background: var(--surface-2);
    border: 1px solid var(--hairline);
    border-radius: var(--radius-sm);
    padding: var(--space-3);
    transition: border-color 0.15s, box-shadow 0.15s;
  }
  textarea::placeholder { color: var(--faint); }
  textarea:focus {
    outline: none;
    border-color: var(--accent-strong);
    box-shadow: var(--focus-ring);
  }

  .actions {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    margin-top: var(--space-3);
  }
  .hint { color: var(--muted); }

  .submit {
    border: 0;
    background: var(--accent);
    color: var(--on-accent);
    font-family: var(--font-label);
    font-weight: var(--text-medium);
    font-size: 0.95rem;
    letter-spacing: 0.04em;
    padding: 0.7rem 1.4rem;
    border-radius: var(--radius-sm);
    cursor: pointer;
    transition: background 0.15s, transform 0.05s;
  }
  .submit:hover:not(:disabled) { background: var(--accent-strong); }
  .submit:active:not(:disabled) { transform: translateY(1px); }
  .submit:disabled { opacity: 0.5; cursor: not-allowed; }

  /* --- Svar --- */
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
    white-space: pre-wrap;
  }
  /* Blinkande markör medan svaret strömmar in */
  .answer-body.streaming::after {
    content: '';
    display: inline-block;
    width: 0.5ch;
    height: 1.1em;
    margin-left: 1px;
    background: var(--accent-strong);
    vertical-align: text-bottom;
    animation: blink 1s steps(2, start) infinite;
  }
  @keyframes blink { to { visibility: hidden; } }

  /* --- Spara i arkiv --- */
  .save {
    border-top: 1px solid var(--hairline);
    margin-top: var(--space-4);
    padding-top: var(--space-3);
  }
  .opt-in {
    display: flex;
    align-items: flex-start;
    gap: var(--space-2);
    font-family: var(--font-text);
    font-size: var(--size-small);
    color: var(--muted);
    margin-bottom: var(--space-3);
  }
  .opt-in input { margin-top: 0.2rem; flex-shrink: 0; accent-color: var(--accent-strong); }
  .save-actions {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
  }
  .submit--sm { padding: 0.55rem 1.1rem; font-size: var(--size-label); }
  .saved-note {
    margin: 0;
    font-family: var(--font-text);
    font-size: var(--size-small);
    color: var(--calm-ink);
  }
  .linklike {
    border: 0;
    background: transparent;
    font-family: var(--font-label);
    font-weight: var(--text-medium);
    font-size: var(--size-label);
    letter-spacing: var(--tracking-label);
    text-transform: uppercase;
    color: var(--accent-ink);
    cursor: pointer;
  }
  .linklike:hover { color: var(--accent-strong); }

  /* --- Lägen --- */
  .notice {
    background: var(--calm-soft);
    border-color: var(--calm);
  }
  .notice-label { color: var(--calm-ink); display: block; margin-bottom: var(--space-2); }

  .error {
    background: var(--error-soft);
    border-color: var(--error);
    color: var(--error);
    font-size: var(--size-small);
  }
</style>
