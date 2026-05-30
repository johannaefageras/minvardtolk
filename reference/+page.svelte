<script lang="ts">
  import { enhance } from '$app/forms';
  import type { ActionData } from './$types';

  let { form }: { form: ActionData } = $props();

  // Växla mellan logga in / registrera. Behåll registreringsläge om ett
  // registreringsfel kom tillbaka, annars utgå från det formen senast var i.
  let mode = $state<'login' | 'register'>(form?.mode ?? 'login');

  function setMode(m: 'login' | 'register') {
    mode = m;
  }
</script>

<svelte:head>
  <title>{mode === 'login' ? 'Logga in' : 'Skapa konto'} – Vårdtolken</title>
</svelte:head>

<main class="wrap">
  <section class="card">
    <header class="head">
      <h1>Vårdtolken</h1>
      <p class="tagline">Förstå ditt vårdspråk – lugnt och på dina villkor.</p>
    </header>

    <div class="tabs" role="tablist">
      <button
        role="tab"
        aria-selected={mode === 'login'}
        class:active={mode === 'login'}
        onclick={() => setMode('login')}
      >Logga in</button>
      <button
        role="tab"
        aria-selected={mode === 'register'}
        class:active={mode === 'register'}
        onclick={() => setMode('register')}
      >Skapa konto</button>
    </div>

    {#if form?.error}
      <p class="error" role="alert">{form.error}</p>
    {/if}

    <form method="POST" action={mode === 'login' ? '?/login' : '?/register'} use:enhance>
      <label>
        <span>E-post</span>
        <input
          type="email"
          name="email"
          autocomplete="email"
          required
          value={form?.email ?? ''}
        />
      </label>

      <label>
        <span>Lösenord</span>
        <input
          type="password"
          name="password"
          autocomplete={mode === 'login' ? 'current-password' : 'new-password'}
          required
          minlength={mode === 'register' ? 8 : undefined}
        />
      </label>

      {#if mode === 'register'}
        <div class="consent">
          <p class="consent-title">Innan du börjar använda Vårdtolken</p>
          <p>
            Vårdtolken hjälper dig att förstå medicinskt språk – journaltext, provsvar och
            liknande. För att kunna göra det behöver appen behandla det du klistrar in.
            Eftersom sådan text kan innehålla uppgifter om din hälsa, som är särskilt
            skyddade, vill vi att du förstår och godkänner följande:
          </p>
          <ul>
            <li>
              Den text du klistrar in skickas till en AI-tjänst (Anthropic) som översätter
              den. AI-tjänsten behandlar texten på servrar i USA. Överföringen skyddas av
              EU-godkända standardavtalsklausuler, och tjänsten sparar inte din text efter
              att svaret levererats.
            </li>
            <li>
              Det du själv väljer att spara i ditt arkiv lagras i en databas inom EU. Du kan
              radera enskilda översättningar, hela ditt arkiv och hela ditt konto när du vill.
            </li>
            <li>
              Vårdtolken är inte vård, ställer inga diagnoser och ger inga medicinska råd. Vid
              frågor om vad något betyder för din hälsa, vänd dig till din vårdgivare.
            </li>
            <li>
              Du kan när som helst återkalla ditt samtycke. Då kan appen inte längre behandla
              ny text, och du kan välja att radera det du sparat.
            </li>
          </ul>

          <label class="check">
            <input type="checkbox" name="consent" />
            <span>
              Jag har läst informationen ovan och samtycker till att Vårdtolken behandlar den
              text jag matar in, inklusive eventuella hälsouppgifter, på det sätt som beskrivs
              här och i integritetspolicyn.
            </span>
          </label>
        </div>
      {/if}

      <button type="submit" class="submit">
        {mode === 'login' ? 'Logga in' : 'Skapa konto'}
      </button>
    </form>
  </section>
</main>

<style>
  .wrap {
    min-height: 100dvh;
    display: grid;
    place-items: center;
    padding: 2rem 1.25rem;
    background:
      radial-gradient(120% 120% at 50% 0%, var(--vt-bg-top) 0%, var(--vt-bg) 55%);
  }

  .card {
    width: 100%;
    max-width: 30rem;
    background: var(--vt-surface);
    border: 1px solid var(--vt-border);
    border-radius: var(--vt-radius);
    padding: 2rem 1.75rem 1.75rem;
    box-shadow: var(--vt-shadow);
  }

  .head h1 {
    margin: 0;
    font-family: var(--vt-font-display);
    font-size: 1.9rem;
    letter-spacing: -0.01em;
    color: var(--vt-ink);
  }
  .tagline {
    margin: 0.35rem 0 0;
    color: var(--vt-ink-soft);
    font-size: 0.95rem;
  }

  .tabs {
    display: flex;
    gap: 0.25rem;
    margin: 1.5rem 0 1.25rem;
    background: var(--vt-bg);
    border: 1px solid var(--vt-border);
    border-radius: 999px;
    padding: 0.25rem;
  }
  .tabs button {
    flex: 1;
    border: 0;
    background: transparent;
    padding: 0.55rem 0.5rem;
    border-radius: 999px;
    font: inherit;
    font-size: 0.92rem;
    color: var(--vt-ink-soft);
    cursor: pointer;
    transition: background 0.15s, color 0.15s;
  }
  .tabs button.active {
    background: var(--vt-surface);
    color: var(--vt-ink);
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
  }

  form { display: flex; flex-direction: column; gap: 1rem; }

  label { display: flex; flex-direction: column; gap: 0.35rem; }
  label > span { font-size: 0.85rem; color: var(--vt-ink-soft); }

  input[type='email'],
  input[type='password'] {
    font: inherit;
    padding: 0.7rem 0.8rem;
    border: 1px solid var(--vt-border);
    border-radius: calc(var(--vt-radius) * 0.5);
    background: var(--vt-bg);
    color: var(--vt-ink);
    transition: border-color 0.15s, box-shadow 0.15s;
  }
  input[type='email']:focus,
  input[type='password']:focus {
    outline: none;
    border-color: var(--vt-accent);
    box-shadow: 0 0 0 3px var(--vt-accent-soft);
  }

  .consent {
    border: 1px solid var(--vt-border);
    background: var(--vt-bg);
    border-radius: calc(var(--vt-radius) * 0.5);
    padding: 1rem;
    font-size: 0.85rem;
    color: var(--vt-ink-soft);
    line-height: 1.55;
  }
  .consent-title { margin: 0 0 0.5rem; font-weight: 600; color: var(--vt-ink); }
  .consent p { margin: 0 0 0.6rem; }
  .consent ul { margin: 0 0 0.8rem; padding-left: 1.1rem; }
  .consent li { margin-bottom: 0.45rem; }

  .check {
    flex-direction: row;
    align-items: flex-start;
    gap: 0.6rem;
    color: var(--vt-ink);
  }
  .check input { margin-top: 0.2rem; flex-shrink: 0; }

  .submit {
    margin-top: 0.25rem;
    border: 0;
    background: var(--vt-accent);
    color: var(--vt-on-accent);
    font: inherit;
    font-weight: 600;
    padding: 0.8rem;
    border-radius: 999px;
    cursor: pointer;
    transition: filter 0.15s, transform 0.05s;
  }
  .submit:hover { filter: brightness(1.05); }
  .submit:active { transform: translateY(1px); }

  .error {
    background: var(--vt-error-soft);
    color: var(--vt-error);
    border: 1px solid var(--vt-error);
    border-radius: calc(var(--vt-radius) * 0.5);
    padding: 0.65rem 0.8rem;
    margin: 0 0 1rem;
    font-size: 0.9rem;
  }
</style>
