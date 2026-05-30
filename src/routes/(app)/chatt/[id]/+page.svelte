<script lang="ts">
  // Konversationsvyn – lugnt register. Meddelanden som ett samtal mellan "Du"
  // och "Vårdtolken", en inbäddad kontextväljare, och strömmade svar.
  import { enhance } from '$app/forms';
  import { tick } from 'svelte';
  import type { ActionData, PageData } from './$types';

  let { data, form }: { data: PageData; form: ActionData } = $props();

  type Msg = { role: 'user' | 'assistant'; content: string };
  let messages = $state<Msg[]>(data.messages.map((m) => ({ role: m.role, content: m.content })));
  let draft = $state('');
  let sending = $state(false);
  let errorMsg = $state('');
  let scrollEl = $state<HTMLElement | null>(null);

  const selectedCount = $derived(data.selectedIds.length);

  // Byter man konversation (samma route, nytt id) återanvänds komponenten –
  // återställ då de lokala meddelandena till den nya sessionens historik.
  let loadedSessionId = data.session.id;
  $effect(() => {
    if (data.session.id !== loadedSessionId) {
      loadedSessionId = data.session.id;
      messages = data.messages.map((m) => ({ role: m.role, content: m.content }));
      errorMsg = '';
      draft = '';
    }
  });

  async function scrollToBottom() {
    await tick();
    if (scrollEl) scrollEl.scrollTop = scrollEl.scrollHeight;
  }

  async function send() {
    const content = draft.trim();
    if (!content || sending) return;
    draft = '';
    errorMsg = '';
    sending = true;

    messages.push({ role: 'user', content });
    const idx = messages.push({ role: 'assistant', content: '' }) - 1;
    scrollToBottom();

    try {
      const res = await fetch(`/chatt/${data.session.id}/message`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ content })
      });

      if (!res.ok || !res.body) {
        let msg = 'Något gick fel. Försök igen om en stund.';
        try {
          const j = await res.json();
          if (j?.message) msg = j.message;
        } catch {
          /* behåll standardtexten */
        }
        messages.pop(); // ta bort den tomma assistentbubblan
        errorMsg = msg;
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        messages[idx].content += decoder.decode(value, { stream: true });
        scrollToBottom();
      }
      messages[idx].content += decoder.decode();

      if (!messages[idx].content.trim()) {
        messages.pop();
        errorMsg = 'Vårdtolken svarade inte. Försök igen om en stund.';
      }
    } catch {
      if (messages[idx] && !messages[idx].content) messages.pop();
      errorMsg = 'Kunde inte nå chatten. Kontrollera din uppkoppling och försök igen.';
    } finally {
      sending = false;
      scrollToBottom();
    }
  }

  function onKeydown(e: KeyboardEvent) {
    // Enter skickar, Skift+Enter ger ny rad.
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  function formatDate(iso: string): string {
    try {
      return new Intl.DateTimeFormat('sv-SE', { day: 'numeric', month: 'short' }).format(
        new Date(iso)
      );
    } catch {
      return iso;
    }
  }
</script>

<svelte:head>
  <title>{data.session.title ?? 'Samtal'} – Vårdtolken</title>
</svelte:head>

<div class="wrap">
  <header class="bar">
    <a class="back" href="/chatt">← Samtal</a>
    <span class="ref title">{data.session.title ?? 'Nytt samtal'}</span>
  </header>

  <!-- Kontextväljare ------------------------------------------------------- -->
  <details class="context">
    <summary>
      <span class="eyebrow">Välj översättningar</span>
      <span class="ref count">{selectedCount} vald{selectedCount === 1 ? '' : 'a'}</span>
    </summary>

    {#if data.archive.length === 0}
      <p class="ctx-empty">
        Du har inga sparade översättningar än. <a href="/oversatt">Översätt en text</a> och
        spara den, så kan du prata om den här.
      </p>
    {:else}
      <form
        method="POST"
        action="?/setContext"
        use:enhance={() => {
          return ({ update }) => update({ reset: false });
        }}
      >
        <p class="ctx-hint">
          Vårdtolken ser bara de översättningar du bockar i här – inget annat ur ditt arkiv.
        </p>
        <ul class="ctx-list">
          {#each data.archive as t (t.id)}
            <li>
              <label class="ctx-item">
                <input
                  type="checkbox"
                  name="ids"
                  value={t.id}
                  checked={data.selectedIds.includes(t.id)}
                />
                <span class="ctx-title">{t.title}</span>
                <span class="ref ctx-date">{formatDate(t.created_at)}</span>
              </label>
            </li>
          {/each}
        </ul>
        {#if form && 'contextError' in form && form.contextError}
          <p class="inline-error" role="alert">{form.contextError}</p>
        {/if}
        <button class="ctx-save" type="submit">Spara val</button>
      </form>
    {/if}
  </details>

  <!-- Meddelanden ---------------------------------------------------------- -->
  <div class="thread" bind:this={scrollEl}>
    {#if messages.length === 0}
      <div class="intro">
        <p class="lead">
          {#if selectedCount === 0}
            Börja med att bocka i en översättning ovan, så kan vi prata om den. Du kan också
            ställa en allmän fråga om vårdspråk.
          {:else}
            Vad vill du förstå bättre? Fråga om orden, proverna eller hur något går till.
          {/if}
        </p>
        <p class="disclaimer ref">Vårdtolken förklarar språk, inte dina värden.</p>
      </div>
    {/if}

    {#each messages as m, i (i)}
      <div class="msg msg--{m.role}">
        <span class="eyebrow who">{m.role === 'user' ? 'Du' : 'Vårdtolken'}</span>
        <div class="msg-body">{m.content}{#if m.role === 'assistant' && sending && i === messages.length - 1}<span class="cursor"></span>{/if}</div>
      </div>
    {/each}
  </div>

  {#if errorMsg}
    <p class="inline-error" role="alert">{errorMsg}</p>
  {/if}

  <!-- Inmatning ------------------------------------------------------------ -->
  <div class="composer">
    <textarea
      bind:value={draft}
      onkeydown={onKeydown}
      placeholder="Skriv ett meddelande…"
      rows="2"
      disabled={sending}
    ></textarea>
    <button class="send" onclick={send} disabled={sending || !draft.trim()}>
      {sending ? '…' : 'Skicka'}
    </button>
  </div>
</div>

<style>
  .wrap {
    max-width: 44rem;
    margin: 0 auto;
    padding: var(--space-4) var(--space-4) var(--space-5);
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    height: 100%;
    min-height: 0;
  }

  .bar, .context, .composer { flex-shrink: 0; }

  .bar {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-3);
  }
  .back {
    font-family: var(--font-label);
    font-size: var(--size-label);
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  .title { color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  /* --- Kontextväljare --- */
  .context {
    background: var(--surface);
    border: 1px solid var(--hairline);
    border-radius: var(--radius);
    padding: var(--space-3) var(--space-4);
  }
  .context[open] { max-height: min(40dvh, 18rem); overflow-y: auto; }
  .context summary {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-3);
    cursor: pointer;
    list-style: none;
  }
  .context summary::-webkit-details-marker { display: none; }
  .count { color: var(--accent-ink); }
  .ctx-hint, .ctx-empty {
    font-family: var(--font-text);
    font-size: var(--size-small);
    color: var(--muted);
    margin: var(--space-3) 0;
  }
  .ctx-list { list-style: none; margin: 0 0 var(--space-3); padding: 0; }
  .ctx-item {
    display: flex;
    align-items: baseline;
    gap: var(--space-2);
    padding: var(--space-1) 0;
    cursor: pointer;
  }
  .ctx-item input { accent-color: var(--accent-strong); }
  .ctx-title {
    flex: 1;
    font-family: var(--font-text);
    font-size: var(--size-small);
    color: var(--ink);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .ctx-date { color: var(--muted); }
  .ctx-save {
    border: 1px solid var(--hairline);
    background: transparent;
    color: var(--ink);
    font-family: var(--font-label);
    font-weight: var(--text-medium);
    font-size: var(--size-label);
    letter-spacing: 0.08em;
    text-transform: uppercase;
    padding: 0.45rem 1rem;
    border-radius: var(--radius-sm);
    cursor: pointer;
  }
  .ctx-save:hover { border-color: var(--accent-strong); color: var(--accent-ink); }

  /* --- Tråd --- */
  .thread {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    padding: var(--space-3) 0;
  }
  .intro { padding: var(--space-4) 0; }
  .disclaimer { display: block; margin-top: var(--space-3); color: var(--muted); }

  .msg { display: flex; flex-direction: column; gap: var(--space-1); }
  .who { display: block; }
  .msg--user .who { color: var(--accent-ink); }
  .msg--assistant .who { color: var(--calm-ink); }
  .msg-body {
    font-family: var(--font-text);
    font-size: var(--size-body);
    line-height: var(--leading-body);
    color: var(--text);
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }
  .msg--user .msg-body { color: var(--ink); }

  .cursor {
    display: inline-block;
    width: 0.5ch;
    height: 1.1em;
    margin-left: 1px;
    background: var(--calm-ink);
    vertical-align: text-bottom;
    animation: blink 1s steps(2, start) infinite;
  }
  @keyframes blink { to { visibility: hidden; } }

  /* --- Composer --- */
  .composer {
    display: flex;
    gap: var(--space-2);
    align-items: flex-end;
    border-top: 1px solid var(--hairline);
    padding-top: var(--space-3);
    background: var(--bg);
  }
  textarea {
    flex: 1;
    resize: vertical;
    font-family: var(--font-text);
    font-size: var(--size-body);
    line-height: 1.5;
    color: var(--ink);
    background: var(--surface-2);
    border: 1px solid var(--hairline);
    border-radius: var(--radius-sm);
    padding: var(--space-2) var(--space-3);
  }
  textarea:focus {
    outline: none;
    border-color: var(--accent-strong);
    box-shadow: var(--focus-ring);
  }
  .send {
    border: 0;
    background: var(--accent);
    color: var(--on-accent);
    font-family: var(--font-label);
    font-weight: var(--text-medium);
    font-size: var(--size-label);
    letter-spacing: 0.04em;
    text-transform: uppercase;
    padding: 0.7rem 1.2rem;
    border-radius: var(--radius-sm);
    cursor: pointer;
    transition: background 0.15s;
  }
  .send:hover:not(:disabled) { background: var(--accent-strong); }
  .send:disabled { opacity: 0.5; cursor: not-allowed; }

  .inline-error { color: var(--error); font-size: var(--size-small); margin: 0; }
</style>
