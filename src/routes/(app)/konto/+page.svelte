<script lang="ts">
  // Kontovyn – i det lugna registret. Samtycke, utloggning och radering.
  // Radering är medvetet nedtonad men tydligt avgränsad (egen "danger zone"),
  // och kräver att man skriver sin e-post för att bekräfta.
  import { enhance } from '$app/forms';
  import type { ActionData, PageData } from './$types';

  let { data, form }: { data: PageData; form: ActionData } = $props();

  // Härled samtyckesläget till ett av fyra tillstånd.
  const consentState = $derived(
    data.consent.hasConsent
      ? data.consent.needsRenewal
        ? 'needsRenewal'
        : 'active'
      : data.consent.givenAt
        ? 'withdrawn'
        : 'never'
  );

  let confirmText = $state('');

  function formatDate(iso: string | null): string {
    if (!iso) return '–';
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
  <title>Konto – Vårdtolken</title>
</svelte:head>

<div class="wrap">
  <header class="head">
    <p class="eyebrow">Vårdtolken</p>
    <h1>Ditt konto</h1>
  </header>

  {#if form && 'ok' in form && (form.ok === 'consentRenewed' || form.ok === 'consentWithdrawn')}
    <div class="panel ok" role="status">
      {#if form.ok === 'consentRenewed'}Ditt samtycke är förnyat.{/if}
      {#if form.ok === 'consentWithdrawn'}Ditt samtycke är återkallat. Vårdtolken behandlar
        ingen ny text förrän du samtycker igen. Det du redan sparat finns kvar tills du
        själv raderar det.{/if}
    </div>
  {/if}

  <!-- Profil --------------------------------------------------------------- -->
  <section class="panel">
    <p class="eyebrow section-label">Profil</p>
    <form method="POST" action="?/updateProfile" use:enhance>
      <label class="field">
        <span class="ref field-label">Vad vill du bli kallad?</span>
        <input
          type="text"
          name="display_name"
          maxlength="80"
          autocomplete="nickname"
          value={data.displayName ?? ''}
        />
      </label>
      <label class="field">
        <span class="ref field-label">Vilket pronomen ska vi använda?</span>
        <select name="pronoun" value={data.pronoun ?? ''}>
          <option value="">Inget angivet</option>
          <option value="hon">Hon / Henne</option>
          <option value="han">Han / Honom</option>
          <option value="hen">Hen / Henom</option>
          <option value="annat">Annat</option>
        </select>
      </label>
      {#if form && 'profileError' in form && form.profileError}
        <p class="inline-error" role="alert">{form.profileError}</p>
      {/if}
      {#if form && 'ok' in form && form.ok === 'profileSaved'}
        <p class="saved-note" role="status">Sparat.</p>
      {/if}
      <button class="btn btn--accent" type="submit">Spara</button>
    </form>
  </section>

  <!-- Kontoinställningar --------------------------------------------------- -->
  <section class="panel">
    <p class="eyebrow section-label">Kontoinställningar</p>
    <p class="ref field-label">Inloggad som</p>
    <p class="email">{data.email}</p>

    <form method="POST" action="?/changePassword" use:enhance>
      <p class="ref field-label pw-heading">Byt lösenord</p>
      <label class="field">
        <span class="ref field-label">Nuvarande lösenord</span>
        <input type="password" name="current_password" autocomplete="current-password" />
      </label>
      <label class="field">
        <span class="ref field-label">Nytt lösenord</span>
        <input type="password" name="new_password" autocomplete="new-password" />
      </label>
      <label class="field">
        <span class="ref field-label">Bekräfta nytt lösenord</span>
        <input type="password" name="confirm_password" autocomplete="new-password" />
      </label>
      {#if form && 'passwordError' in form && form.passwordError}
        <p class="inline-error" role="alert">{form.passwordError}</p>
      {/if}
      {#if form && 'ok' in form && form.ok === 'passwordChanged'}
        <p class="saved-note" role="status">Lösenordet är ändrat.</p>
      {/if}
      <button class="btn btn--ghost" type="submit">Byt lösenord</button>
    </form>

    <form method="POST" action="?/signOut" use:enhance>
      <button class="btn btn--ghost signout" type="submit">Logga ut</button>
    </form>
  </section>

  <!-- Samtycke ------------------------------------------------------------- -->
  <section class="panel">
    <p class="eyebrow section-label">Samtycke</p>

    {#if consentState === 'active'}
      <p class="status status--ok">Aktivt</p>
      <dl class="meta">
        <div><dt class="ref">Gavs</dt><dd>{formatDate(data.consent.givenAt)}</dd></div>
        <div><dt class="ref">Policyversion</dt><dd>{data.consent.policyVersion}</dd></div>
      </dl>
      <p class="muted">
        Du kan återkalla ditt samtycke när som helst. Då slutar Vårdtolken behandla ny
        text. Redan sparad data raderas inte – det gör du separat nedan.
      </p>
      <form method="POST" action="?/withdrawConsent" use:enhance>
        <button class="btn btn--ghost" type="submit">Återkalla samtycke</button>
      </form>
    {:else if consentState === 'needsRenewal'}
      <p class="status status--warn">Behöver förnyas</p>
      <p class="muted">
        Integritetspolicyn har uppdaterats till version {data.currentPolicyVersion}. Du
        samtyckte till version {data.consent.policyVersion}. Läs igenom och godkänn den nya
        versionen för att kunna översätta text igen.
      </p>
      <form method="POST" action="?/renewConsent" use:enhance>
        <button class="btn btn--accent" type="submit">Godkänn nya policyn</button>
      </form>
    {:else if consentState === 'withdrawn'}
      <p class="status status--warn">Återkallat</p>
      <p class="muted">
        Du har återkallat ditt samtycke. Vårdtolken kan inte behandla ny text förrän du
        samtycker igen. Din sparade data finns kvar tills du raderar den.
      </p>
      <form method="POST" action="?/renewConsent" use:enhance>
        <button class="btn btn--accent" type="submit">Samtyck igen</button>
      </form>
    {:else}
      <p class="status status--warn">Inget samtycke</p>
      <p class="muted">
        Vårdtolken behöver ditt samtycke för att kunna behandla text.
      </p>
      <form method="POST" action="?/renewConsent" use:enhance>
        <button class="btn btn--accent" type="submit">Lämna samtycke</button>
      </form>
    {/if}

    <p class="policy-link">
      <a href="/integritetspolicy">Läs integritetspolicyn →</a>
    </p>
  </section>

  <!-- Radera konto --------------------------------------------------------- -->
  <section class="panel danger">
    <p class="eyebrow section-label danger-label">Radera konto</p>
    <p class="muted">
      Detta raderar ditt konto och allt du sparat – översättningar och chattar – för
      gott. Det går inte att ångra.
    </p>

    {#if form && 'deleteError' in form && form.deleteError}
      <p class="inline-error" role="alert">{form.deleteError}</p>
    {/if}

    <form method="POST" action="?/deleteAccount" use:enhance>
      <label class="confirm">
        <span class="ref">Skriv din e-post för att bekräfta</span>
        <input
          type="text"
          name="confirm"
          bind:value={confirmText}
          autocomplete="off"
          placeholder={data.email}
        />
      </label>
      <button
        class="btn btn--danger"
        type="submit"
        disabled={confirmText.trim().toLowerCase() !== data.email.toLowerCase()}
      >
        Radera kontot permanent
      </button>
    </form>
  </section>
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

  /* Samma lugna huvud som de andra vyerna: h1 nedtonad från den globala
     redaktionella skalan. Inget lead här, så en nätt bottenmarginal på
     huvudet håller avståndet till första panelen i linje med övriga sidor. */
  .head { margin-bottom: var(--space-1); }
  .head h1 { font-size: clamp(1.5rem, 3vw, 1.875rem); }

  .panel {
    background: var(--surface);
    border: 1px solid var(--hairline);
    border-radius: var(--radius);
    box-shadow: var(--shadow-sm);
    padding: var(--space-4) var(--space-5);
  }
  .section-label { display: block; margin-bottom: var(--space-3); }

  .email {
    font-family: var(--font-text);
    font-size: var(--size-lead);
    color: var(--ink);
    overflow-wrap: anywhere;
    margin: 0 0 var(--space-3);
  }
  .field {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    margin-bottom: var(--space-3);
  }
  .field-label { color: var(--muted); }
  .field input,
  .field select {
    font-family: var(--font-text);
    font-size: var(--size-body);
    padding: 0.6rem 0.8rem;
    border: 1px solid var(--hairline);
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    color: var(--ink);
    max-width: 22rem;
  }
  .field input:focus,
  .field select:focus {
    outline: none;
    border-color: var(--accent-strong);
    box-shadow: var(--focus-ring);
  }
  .pw-heading { margin-top: var(--space-4); }
  .signout { margin-top: var(--space-3); }
  .saved-note {
    margin: 0 0 var(--space-3);
    font-family: var(--font-text);
    font-size: var(--size-small);
    color: var(--calm-ink);
  }
  .policy-link {
    margin: var(--space-3) 0 0;
    font-family: var(--font-label);
    font-size: var(--size-label);
    letter-spacing: var(--tracking-label);
    text-transform: uppercase;
  }

  .status {
    font-family: var(--font-display);
    font-weight: var(--text-medium);
    font-size: var(--size-h3);
    margin: 0 0 var(--space-3);
  }
  .status--ok { color: var(--calm-ink); }
  .status--warn { color: var(--accent-ink); }

  .meta {
    display: flex;
    gap: var(--space-5);
    margin: 0 0 var(--space-3);
  }
  .meta dt { margin-bottom: 2px; }
  .meta dd {
    margin: 0;
    font-family: var(--font-text);
    color: var(--ink);
  }

  .muted {
    color: var(--muted);
    font-size: var(--size-small);
    line-height: 1.6;
    margin: 0 0 var(--space-3);
  }

  /* --- Knappar --- */
  .btn {
    border: 1px solid transparent;
    font-family: var(--font-label);
    font-weight: var(--text-medium);
    font-size: var(--size-label);
    letter-spacing: var(--tracking-label);
    text-transform: uppercase;
    padding: 0.6rem 1.1rem;
    border-radius: var(--radius-sm);
    cursor: pointer;
    transition: background 0.15s, border-color 0.15s, color 0.15s;
  }
  .btn--accent { background: var(--accent); color: var(--on-accent); }
  .btn--accent:hover { background: var(--accent-strong); }
  .btn--ghost {
    background: transparent;
    border-color: var(--hairline);
    color: var(--ink);
  }
  .btn--ghost:hover { border-color: var(--muted); }
  .btn--danger {
    background: transparent;
    border-color: var(--error);
    color: var(--error);
  }
  .btn--danger:hover:not(:disabled) { background: var(--error); color: var(--surface); }
  .btn--danger:disabled { opacity: 0.45; cursor: not-allowed; }

  /* --- Danger zone --- */
  .danger { border-color: var(--error-soft); }
  .danger-label { color: var(--error); }
  .confirm { display: flex; flex-direction: column; gap: var(--space-1); margin-bottom: var(--space-3); }
  .confirm input {
    font-family: var(--font-text);
    font-size: var(--size-body);
    padding: 0.6rem 0.8rem;
    border: 1px solid var(--hairline);
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    color: var(--ink);
    max-width: 22rem;
  }
  .confirm input:focus {
    outline: none;
    border-color: var(--error);
    box-shadow: 0 0 0 3px var(--error-soft);
  }

  /* --- Besked --- */
  .ok { background: var(--calm-soft); border-color: var(--calm); color: var(--text); }
  .inline-error {
    color: var(--error);
    font-size: var(--size-small);
    margin: 0 0 var(--space-3);
  }
</style>
