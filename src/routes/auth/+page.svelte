<script lang="ts">
  import { enhance } from '$app/forms';
  import { supabase } from '$lib/supabase';
  import type { ActionData } from './$types';

  let { form }: { form: ActionData } = $props();

  // Växla mellan logga in / registrera. Behåll registreringsläge om ett
  // registreringsfel kom tillbaka, annars utgå från det formen senast var i.
  let mode = $state<'login' | 'register'>((form?.mode as 'login' | 'register') ?? 'login');

  let googleError = $state('');

  function setMode(m: 'login' | 'register') {
    mode = m;
  }

  // Google-inloggning: samma OAuth-flöde för både logga in och registrera.
  // Webbläsarklienten lägger PKCE-verifieraren i en cookie som server-callbacken
  // (/auth/callback) läser när den växlar koden mot en session. Samtycke hanteras
  // separat där – Google-användare har inte kryssat i kryssrutan, så callbacken
  // lotsar dem som saknar samtycke vidare till /auth/samtycke.
  async function signInWithGoogle() {
    googleError = '';
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` }
    });
    if (error) {
      googleError = 'Kunde inte starta Google-inloggningen. Försök igen.';
    }
  }
</script>

<svelte:head>
  <title>{mode === 'login' ? 'Logga in' : 'Skapa konto'} – Vårdtolken</title>
</svelte:head>

<main class="wrap">
  <section class="card">
    <header class="head">
      <h1>Vårdtolken</h1>
      <p class="eyebrow tagline">en hjälp att förstå vårdspråk</p>
      <p class="lead head-lead">Lugnt, tydligt och på dina villkor.</p>
    </header>
    <hr class="rule rule--hair" />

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

    {#if form?.awaitingConfirmation}
      <p class="notice" role="status">
        Nästan klart. Vi har skickat ett bekräftelsemejl till {form.email}. Öppna länken
        i mejlet för att aktivera ditt konto, så kan du logga in här. Har du redan ett
        konto? Logga in i stället.
      </p>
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

      <button type="submit" class="submit">
        {mode === 'login' ? 'Logga in' : 'Skapa konto'}
      </button>
    </form>

    <div class="divider"><span>eller</span></div>

    {#if googleError}
      <p class="error" role="alert">{googleError}</p>
    {/if}

    <button class="google-btn" type="button" onclick={signInWithGoogle} aria-label="Fortsätt med Google">
      <img src="/svgs/google.svg" alt="" aria-hidden="true" />
      Fortsätt med Google
    </button>

    {#if mode === 'register'}
      <p class="google-note">
        När du skapar ett konto får du godkänna hur Vårdtolken behandlar din text i nästa
        steg, innan du kan använda tjänsten.
      </p>
    {/if}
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

  /* --- Masthead --- */
  .head { text-align: center; }
  .head h1 {
    margin: 0;
    font-family: var(--font-display);
    font-weight: var(--text-medium);
    font-size: clamp(2.25rem, 7vw, 3rem);
    letter-spacing: 0.01em;
    color: var(--ink);
  }
  .tagline { display: block; margin: var(--space-2) 0 0; }
  .head-lead {
    margin: var(--space-2) auto 0;
    max-width: none;
    color: var(--muted);
  }
  .rule--hair { margin: var(--space-4) 0; }

  /* --- Flikar: redaktionell understruken segmentväljare --- */
  .tabs {
    display: flex;
    gap: var(--space-4);
    justify-content: center;
    margin: 0 0 var(--space-4);
  }
  .tabs button {
    border: 0;
    background: transparent;
    padding: var(--space-1) 0 0.55rem;
    font-family: var(--font-label);
    font-weight: var(--text-medium);
    font-size: var(--size-label);
    letter-spacing: var(--tracking-label);
    text-transform: uppercase;
    color: var(--muted);
    cursor: pointer;
    border-bottom: 2px solid transparent;
    transition: color 0.15s, border-color 0.15s;
  }
  .tabs button:hover { color: var(--ink); }
  .tabs button.active {
    color: var(--ink);
    border-bottom-color: var(--accent-strong);
  }

  form { display: flex; flex-direction: column; gap: var(--space-4); }

  label { display: flex; flex-direction: column; gap: var(--space-1); }
  label > span {
    font-family: var(--font-label);
    font-weight: var(--text-medium);
    font-size: var(--size-label);
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--muted);
  }

  input[type='email'],
  input[type='password'] {
    font-family: var(--font-text);
    font-size: var(--size-body);
    padding: 0.7rem 0.85rem;
    border: 1px solid var(--hairline);
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    color: var(--ink);
    transition: border-color 0.15s, box-shadow 0.15s;
  }
  input[type='email']:focus,
  input[type='password']:focus {
    outline: none;
    border-color: var(--accent-strong);
    box-shadow: var(--focus-ring);
  }

  /* --- Skicka --- */
  .submit {
    margin-top: var(--space-1);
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

  /* --- Fel (formulärfel) --- */
  .error {
    background: var(--error-soft);
    color: var(--error);
    border: 1px solid var(--error);
    border-radius: var(--radius-sm);
    padding: 0.65rem 0.85rem;
    margin: 0 0 var(--space-3);
    font-size: var(--size-small);
  }

  /* --- Lugnt besked (salvia) – bekräftelse, inte ett fel --- */
  .notice {
    background: var(--calm-soft);
    color: var(--text);
    border: 1px solid var(--calm);
    border-radius: var(--radius-sm);
    padding: 0.75rem 0.9rem;
    margin: 0 0 var(--space-3);
    font-size: var(--size-small);
    line-height: 1.55;
  }

  /* --- Avdelare --- */
  .divider {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    margin: var(--space-4) 0;
  }
  .divider::before,
  .divider::after {
    content: '';
    flex: 1;
    border-top: 1px solid var(--hairline);
  }
  .divider span {
    font-family: var(--font-label);
    font-size: var(--size-label);
    letter-spacing: var(--tracking-label);
    text-transform: uppercase;
    color: var(--muted);
  }

  /* --- Google-knapp (ljus variant, fullfärgs-G enligt Googles riktlinjer) --- */
  .google-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.6rem;
    width: 100%;
    /* Matchar höjden på "Logga in" (padding 0.85rem, ingen kant): vi drar bort
       1px för kanten så total höjd blir densamma med border-box. */
    padding: calc(0.85rem - 1px) 1rem;
    background: #faf7f0; /* nedtonat varmt vitt, lyfter mot ytan utan att vara skarpt */
    border: 1px solid var(--hairline);
    border-radius: var(--radius-sm);
    color: var(--ink);
    font-family: var(--font-label);
    font-weight: var(--text-medium);
    font-size: 0.95rem;
    letter-spacing: 0; /* gemener, inte versaler – Google-igenkänning före intern stil */
    text-transform: none;
    cursor: pointer;
    transition: background 0.15s;
  }
  /* Mjuk varm hover – ingen mörk kant. */
  .google-btn:hover { background: #f1ece2; }
  .google-btn:focus-visible { outline: none; box-shadow: var(--focus-ring); }
  .google-btn img { width: 18px; height: 18px; }

  .google-note {
    margin: var(--space-2) 0 0;
    font-size: var(--size-small);
    color: var(--muted);
    line-height: 1.5;
  }
</style>
