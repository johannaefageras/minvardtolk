# Profil- och kontoinställningspaneler på /konto — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a Profil panel (display name + pronoun) and a Kontoinställningar panel (email + password change) to /konto, plus a read-only privacy-policy page linked from the consent panel.

**Architecture:** Pure, unit-testable helpers in `$lib/server` (mirroring `consent.ts`) hold validation and DB writes; the SvelteKit `load` and form actions stay thin and call the helpers. A new public route renders the existing `ConsentText` component read-only.

**Tech Stack:** SvelteKit 2 (Svelte 5 runes), Supabase (`profiles` table + Supabase Auth), Vitest.

---

## File Structure

- `supabase/schema.sql` — add `pronoun text` to `profiles`.
- `supabase/migrations/20260530000000_add_profile_pronoun.sql` — new; `ALTER` for deployed DBs.
- `src/lib/server/profile.ts` — new; `getProfile`, `normalizeProfileInput`, `updateProfile`.
- `src/lib/server/profile.test.ts` — new; unit tests for the above.
- `src/lib/server/password.ts` — new; `validatePasswordChange`, `MIN_PASSWORD_LENGTH`.
- `src/lib/server/password.test.ts` — new; unit tests.
- `src/routes/(app)/konto/+page.server.ts` — modify `load`; add `updateProfile` + `changePassword` actions.
- `src/routes/(app)/konto/+page.svelte` — new Profil panel, rebuilt Kontoinställningar panel, policy link.
- `src/routes/integritetspolicy/+page.svelte` — new read-only policy page.

---

## Task 1: Schema + migration for `pronoun`

**Files:**
- Modify: `supabase/schema.sql` (the `create table public.profiles` block)
- Create: `supabase/migrations/20260530000000_add_profile_pronoun.sql`

- [ ] **Step 1: Add the column to the schema source of truth**

In `supabase/schema.sql`, change the `profiles` table's `display_name` line so the column is followed by `pronoun`. Find:

```sql
  user_id                uuid        primary key references auth.users (id) on delete cascade,
  display_name           text,
```

Replace with:

```sql
  user_id                uuid        primary key references auth.users (id) on delete cascade,
  display_name           text,
  pronoun                text,
```

- [ ] **Step 2: Create the migration for already-deployed databases**

Create `supabase/migrations/20260530000000_add_profile_pronoun.sql`:

```sql
-- Lägg till valfritt pronomen på profilen (hon/han/hen, validering sker i appen).
-- Repots första migration: schema.sql är källa för nya databaser, migrationer
-- uppdaterar redan utrullade.
alter table public.profiles add column if not exists pronoun text;

comment on column public.profiles.pronoun is 'Valfritt pronomen (hon/han/hen). Validering i applikationen. NULL = inget angivet.';
```

- [ ] **Step 3: Commit**

```bash
git add supabase/schema.sql supabase/migrations/20260530000000_add_profile_pronoun.sql
git commit -m "feat(db): lägg till pronoun-kolumn på profiles"
```

---

## Task 2: `profile.ts` helper (TDD)

**Files:**
- Create: `src/lib/server/profile.ts`
- Test: `src/lib/server/profile.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/lib/server/profile.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { normalizeProfileInput, updateProfile, getProfile } from './profile';

// Minimal fake of the Supabase query builder for `profiles`.
function makeSupabase(opts: {
  selectResult?: { data: unknown; error: unknown };
  updateRows?: unknown[];
  updateError?: unknown;
}) {
  const builder: Record<string, unknown> = {};
  builder.from = () => builder;
  builder.select = () => builder;
  builder.eq = () => builder;
  builder.single = () => Promise.resolve(opts.selectResult ?? { data: null, error: null });
  builder.update = () => ({
    eq: () => ({
      select: () =>
        Promise.resolve({ data: opts.updateRows ?? [], error: opts.updateError ?? null })
    })
  });
  return builder as unknown as import('@supabase/supabase-js').SupabaseClient;
}

describe('normalizeProfileInput', () => {
  it('trims the display name and accepts a valid pronoun', () => {
    const r = normalizeProfileInput({ displayName: '  Kim  ', pronoun: 'hen' });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value).toEqual({ display_name: 'Kim', pronoun: 'hen' });
  });

  it('maps an empty display name to null', () => {
    const r = normalizeProfileInput({ displayName: '   ', pronoun: '' });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value).toEqual({ display_name: null, pronoun: null });
  });

  it('rejects an over-long display name', () => {
    const r = normalizeProfileInput({ displayName: 'x'.repeat(81), pronoun: '' });
    expect(r.ok).toBe(false);
  });

  it('rejects an unknown pronoun', () => {
    const r = normalizeProfileInput({ displayName: 'Kim', pronoun: 'zhe' });
    expect(r.ok).toBe(false);
  });
});

describe('updateProfile zero-rows guard', () => {
  it('returns ok:false when no row is updated', async () => {
    const sb = makeSupabase({ updateRows: [] });
    const r = await updateProfile(sb, 'u1', { display_name: 'Kim', pronoun: 'hen' });
    expect(r.ok).toBe(false);
  });

  it('returns ok:true when exactly one row is updated', async () => {
    const sb = makeSupabase({ updateRows: [{ user_id: 'u1' }] });
    const r = await updateProfile(sb, 'u1', { display_name: 'Kim', pronoun: 'hen' });
    expect(r.ok).toBe(true);
  });

  it('returns ok:false on DB error', async () => {
    const sb = makeSupabase({ updateError: { message: 'connection refused' } });
    const r = await updateProfile(sb, 'u1', { display_name: null, pronoun: null });
    expect(r.ok).toBe(false);
  });
});

describe('getProfile', () => {
  it('returns the stored fields', async () => {
    const sb = makeSupabase({
      selectResult: { data: { display_name: 'Kim', pronoun: 'hen' }, error: null }
    });
    const p = await getProfile(sb, 'u1');
    expect(p).toEqual({ displayName: 'Kim', pronoun: 'hen' });
  });

  it('returns empty fields on read error', async () => {
    const sb = makeSupabase({ selectResult: { data: null, error: { message: 'x' } } });
    const p = await getProfile(sb, 'u1');
    expect(p).toEqual({ displayName: null, pronoun: null });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- profile`
Expected: FAIL — `Cannot find module './profile'`.

- [ ] **Step 3: Write the implementation**

Create `src/lib/server/profile.ts`:

```ts
// =============================================================================
// profile.ts – appspecifik profil (visningsnamn + pronomen), server-side
// =============================================================================
// E-post/lösenord bor i auth.users; här hanteras bara profiles-fälten. Samma
// nollrads-skydd som consent.ts: en update som inte träffar någon rad får inte
// passera tyst.
// =============================================================================

import type { SupabaseClient } from '@supabase/supabase-js';

export const ALLOWED_PRONOUNS = ['hon', 'han', 'hen'] as const;
export type Pronoun = (typeof ALLOWED_PRONOUNS)[number];

const MAX_DISPLAY_NAME = 80;

export interface ProfileFields {
  displayName: string | null;
  pronoun: Pronoun | null;
}

export interface ProfileUpdate {
  display_name: string | null;
  pronoun: Pronoun | null;
}

/** Läser profilens visningsnamn och pronomen. RLS filtrerar på inloggad användare. */
export async function getProfile(supabase: SupabaseClient, userId: string): Promise<ProfileFields> {
  const { data, error } = await supabase
    .from('profiles')
    .select('display_name, pronoun')
    .eq('user_id', userId)
    .single();

  if (error || !data) {
    if (error) {
      console.error('[profile] getProfile DB-fel:', {
        code: (error as { code?: string }).code,
        message: error.message
      });
    }
    return { displayName: null, pronoun: null };
  }

  const pronoun = data.pronoun as string | null;
  return {
    displayName: (data.display_name as string | null) ?? null,
    pronoun: pronoun && (ALLOWED_PRONOUNS as readonly string[]).includes(pronoun)
      ? (pronoun as Pronoun)
      : null
  };
}

/** Validerar och normaliserar rå formulärinmatning. Tomt namn -> null. */
export function normalizeProfileInput(raw: {
  displayName: string;
  pronoun: string;
}): { ok: true; value: ProfileUpdate } | { ok: false; error: string } {
  const trimmed = raw.displayName.trim();
  if (trimmed.length > MAX_DISPLAY_NAME) {
    return { ok: false, error: `Namnet får vara högst ${MAX_DISPLAY_NAME} tecken.` };
  }

  const pronoun = raw.pronoun.trim();
  if (pronoun !== '' && !(ALLOWED_PRONOUNS as readonly string[]).includes(pronoun)) {
    return { ok: false, error: 'Ogiltigt pronomen.' };
  }

  return {
    ok: true,
    value: {
      display_name: trimmed === '' ? null : trimmed,
      pronoun: pronoun === '' ? null : (pronoun as Pronoun)
    }
  };
}

/**
 * Skriver profiluppdateringen. Returnerar ok:false vid DB-fel eller om ingen
 * rad träffades (tyst nollrads-uppdatering får inte tolkas som lyckad).
 */
export async function updateProfile(
  supabase: SupabaseClient,
  userId: string,
  value: ProfileUpdate
): Promise<{ ok: boolean }> {
  const { data, error } = await supabase
    .from('profiles')
    .update({ display_name: value.display_name, pronoun: value.pronoun })
    .eq('user_id', userId)
    .select('user_id');

  if (error) {
    console.error('[profile] updateProfile DB-fel:', {
      code: (error as { code?: string }).code,
      message: error.message
    });
    return { ok: false };
  }
  if (!data || data.length === 0) {
    return { ok: false };
  }
  return { ok: true };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- profile`
Expected: PASS (all profile.test.ts cases).

- [ ] **Step 5: Commit**

```bash
git add src/lib/server/profile.ts src/lib/server/profile.test.ts
git commit -m "feat(server): profile-helper med validering och nollrads-skydd"
```

---

## Task 3: `password.ts` helper (TDD)

**Files:**
- Create: `src/lib/server/password.ts`
- Test: `src/lib/server/password.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/lib/server/password.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { validatePasswordChange, MIN_PASSWORD_LENGTH } from './password';

describe('validatePasswordChange', () => {
  it('requires the current password', () => {
    const r = validatePasswordChange({
      currentPassword: '',
      newPassword: 'longenough1',
      confirmPassword: 'longenough1'
    });
    expect(r.ok).toBe(false);
  });

  it('rejects a too-short new password', () => {
    const r = validatePasswordChange({
      currentPassword: 'old',
      newPassword: 'short',
      confirmPassword: 'short'
    });
    expect(r.ok).toBe(false);
  });

  it('rejects when new and confirm differ', () => {
    const r = validatePasswordChange({
      currentPassword: 'old',
      newPassword: 'longenough1',
      confirmPassword: 'longenough2'
    });
    expect(r.ok).toBe(false);
  });

  it('accepts a valid change', () => {
    const r = validatePasswordChange({
      currentPassword: 'old',
      newPassword: 'x'.repeat(MIN_PASSWORD_LENGTH),
      confirmPassword: 'x'.repeat(MIN_PASSWORD_LENGTH)
    });
    expect(r.ok).toBe(true);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- password`
Expected: FAIL — `Cannot find module './password'`.

- [ ] **Step 3: Write the implementation**

Create `src/lib/server/password.ts`:

```ts
// =============================================================================
// password.ts – validering för lösenordsbyte (server-side, ren funktion)
// =============================================================================
// Själva verifieringen av nuvarande lösenord och uppdateringen görs mot
// Supabase Auth i actionen. Här ligger bara den rena, testbara valideringen.
// =============================================================================

export const MIN_PASSWORD_LENGTH = 8;

export function validatePasswordChange(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): { ok: true } | { ok: false; error: string } {
  if (!input.currentPassword.trim()) {
    return { ok: false, error: 'Fyll i ditt nuvarande lösenord.' };
  }
  if (input.newPassword.length < MIN_PASSWORD_LENGTH) {
    return { ok: false, error: `Det nya lösenordet behöver vara minst ${MIN_PASSWORD_LENGTH} tecken.` };
  }
  if (input.newPassword !== input.confirmPassword) {
    return { ok: false, error: 'Lösenorden stämmer inte överens.' };
  }
  return { ok: true };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- password`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/server/password.ts src/lib/server/password.test.ts
git commit -m "feat(server): validering för lösenordsbyte"
```

---

## Task 4: konto `load` + `updateProfile` and `changePassword` actions

**Files:**
- Modify: `src/routes/(app)/konto/+page.server.ts`

- [ ] **Step 1: Add helper imports**

In `src/routes/(app)/konto/+page.server.ts`, after the existing `import { createAdminClient } from '$lib/server/admin';` line, add:

```ts
import { getProfile, normalizeProfileInput, updateProfile } from '$lib/server/profile';
import { validatePasswordChange } from '$lib/server/password';
```

- [ ] **Step 2: Extend `load` to return profile fields**

Replace the body of `load` (the part from `const consent = ...` through the `return { ... }`) with:

```ts
  const [consent, profile] = await Promise.all([
    getConsentStatus(locals.supabase, user.id),
    getProfile(locals.supabase, user.id)
  ]);

  return {
    email: user.email ?? '',
    displayName: profile.displayName,
    pronoun: profile.pronoun,
    consent,
    currentPolicyVersion: CURRENT_POLICY_VERSION
  };
```

- [ ] **Step 3: Add the `updateProfile` action**

In the `actions` object, add this action (place it before `signOut`):

```ts
  // ---- Uppdatera profil (visningsnamn + pronomen) ------------------------
  updateProfile: async ({ request, locals }) => {
    const { user } = await locals.safeGetSession();
    if (!user) return fail(401, { profileError: 'Du behöver vara inloggad.' });

    const form = await request.formData();
    const normalized = normalizeProfileInput({
      displayName: String(form.get('display_name') ?? ''),
      pronoun: String(form.get('pronoun') ?? '')
    });
    if (!normalized.ok) {
      return fail(400, { profileError: normalized.error });
    }

    const result = await updateProfile(locals.supabase, user.id, normalized.value);
    if (!result.ok) {
      return fail(500, { profileError: 'Kunde inte spara profilen. Försök igen.' });
    }

    return { ok: 'profileSaved' as const };
  },
```

- [ ] **Step 4: Add the `changePassword` action**

Add this action right after `updateProfile`:

```ts
  // ---- Byt lösenord -------------------------------------------------------
  // Verifierar nuvarande lösenord (signInWithPassword) innan updateUser, så att
  // en övertagen/öppen session inte kan byta lösenord utan att kunna det gamla.
  changePassword: async ({ request, locals }) => {
    const { user } = await locals.safeGetSession();
    if (!user?.email) return fail(401, { passwordError: 'Du behöver vara inloggad.' });

    const form = await request.formData();
    const currentPassword = String(form.get('current_password') ?? '');
    const newPassword = String(form.get('new_password') ?? '');
    const confirmPassword = String(form.get('confirm_password') ?? '');

    const valid = validatePasswordChange({ currentPassword, newPassword, confirmPassword });
    if (!valid.ok) {
      return fail(400, { passwordError: valid.error });
    }

    // Verifiera nuvarande lösenord. Vagt fel om det inte stämmer.
    const { error: signInError } = await locals.supabase.auth.signInWithPassword({
      email: user.email,
      password: currentPassword
    });
    if (signInError) {
      return fail(400, { passwordError: 'Nuvarande lösenord stämmer inte.' });
    }

    const { error: updateError } = await locals.supabase.auth.updateUser({ password: newPassword });
    if (updateError) {
      return fail(500, { passwordError: 'Kunde inte byta lösenord. Försök igen om en stund.' });
    }

    return { ok: 'passwordChanged' as const };
  },
```

- [ ] **Step 5: Type-check**

Run: `npm run check`
Expected: No errors related to konto/+page.server.ts.

- [ ] **Step 6: Commit**

```bash
git add src/routes/\(app\)/konto/+page.server.ts
git commit -m "feat(konto): load profil + updateProfile/changePassword actions"
```

---

## Task 5: konto UI — Profil panel, Kontoinställningar panel, policy link

**Files:**
- Modify: `src/routes/(app)/konto/+page.svelte`

- [ ] **Step 1: Replace the "Inloggad som" panel with Profil + Kontoinställningar panels**

In `src/routes/(app)/konto/+page.svelte`, find the entire `<!-- Inloggning ... -->` section block:

```svelte
  <!-- Inloggning ----------------------------------------------------------- -->
  <section class="panel">
    <p class="eyebrow section-label">Inloggad som</p>
    <p class="email">{data.email}</p>
    <form method="POST" action="?/signOut" use:enhance>
      <button class="btn btn--ghost" type="submit">Logga ut</button>
    </form>
  </section>
```

Replace it with:

```svelte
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
          <option value="hon">hon</option>
          <option value="han">han</option>
          <option value="hen">hen</option>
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
```

- [ ] **Step 2: Scope the top success banner to consent messages only**

Find the top banner block:

```svelte
  {#if form && 'ok' in form && form.ok}
    <div class="panel ok" role="status">
      {#if form.ok === 'consentRenewed'}Ditt samtycke är förnyat.{/if}
      {#if form.ok === 'consentWithdrawn'}Ditt samtycke är återkallat. Vårdtolken behandlar
        ingen ny text förrän du samtycker igen. Det du redan sparat finns kvar tills du
        själv raderar det.{/if}
    </div>
  {/if}
```

Replace the opening `{#if}` line so the banner only renders for consent results (otherwise `profileSaved`/`passwordChanged` would render an empty banner):

```svelte
  {#if form && 'ok' in form && (form.ok === 'consentRenewed' || form.ok === 'consentWithdrawn')}
    <div class="panel ok" role="status">
      {#if form.ok === 'consentRenewed'}Ditt samtycke är förnyat.{/if}
      {#if form.ok === 'consentWithdrawn'}Ditt samtycke är återkallat. Vårdtolken behandlar
        ingen ny text förrän du samtycker igen. Det du redan sparat finns kvar tills du
        själv raderar det.{/if}
    </div>
  {/if}
```

- [ ] **Step 3: Add the policy link inside the Samtycke section**

Find the closing of the Samtycke `<section>` — the final `{/if}` of the consent-state block followed by `</section>`:

```svelte
      <form method="POST" action="?/renewConsent" use:enhance>
        <button class="btn btn--accent" type="submit">Lämna samtycke</button>
      </form>
    {/if}
  </section>
```

Replace with (adds the policy link after the state block, before `</section>`):

```svelte
      <form method="POST" action="?/renewConsent" use:enhance>
        <button class="btn btn--accent" type="submit">Lämna samtycke</button>
      </form>
    {/if}

    <p class="policy-link">
      <a href="/integritetspolicy">Läs integritetspolicyn →</a>
    </p>
  </section>
```

- [ ] **Step 4: Add styles for fields, saved-note, spacing**

In the `<style>` block, find the `.email` rule:

```svelte
  .email {
    font-family: var(--font-text);
    font-size: var(--size-lead);
    color: var(--ink);
    overflow-wrap: anywhere;
    margin: 0 0 var(--space-3);
  }
```

Add immediately after it:

```svelte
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
```

- [ ] **Step 5: Type-check and run the test suite**

Run: `npm run check && npm test`
Expected: No new errors; all tests pass.

- [ ] **Step 6: Commit**

```bash
git add src/routes/\(app\)/konto/+page.svelte
git commit -m "feat(konto): profil- och kontoinställningspaneler + policylänk"
```

---

## Task 6: Read-only privacy-policy page

**Files:**
- Create: `src/routes/integritetspolicy/+page.svelte`

- [ ] **Step 1: Create the page**

Create `src/routes/integritetspolicy/+page.svelte`:

```svelte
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
```

- [ ] **Step 2: Type-check**

Run: `npm run check`
Expected: No errors.

- [ ] **Step 3: Manual verification**

Run: `npm run dev`, then:
- Visit `/integritetspolicy` while logged out → the policy text renders (no redirect to /auth).
- From `/konto`, the Samtycke panel's "Läs integritetspolicyn →" link opens it.

- [ ] **Step 4: Commit**

```bash
git add src/routes/integritetspolicy/+page.svelte
git commit -m "feat: läsbar integritetspolicy-sida"
```

---

## Manual verification (after all tasks)

Run `npm run dev` and log in, then on `/konto`:

- **Profil:** set a name and pronoun, Spara → "Sparat." Reload → values persist. Clear the name, Spara → name is removed (null). Tamper the select value in devtools to something invalid and submit → "Ogiltigt pronomen." (no save).
- **Byt lösenord:** wrong current password → "Nuvarande lösenord stämmer inte." New password < 8 chars → length error. New ≠ confirm → mismatch error. Correct current + valid matching new → "Lösenordet är ändrat." Log out and log in with the new password.
- **Samtycke:** "Läs integritetspolicyn →" opens `/integritetspolicy`; link shows in every consent state.
- Confirm no passwords or pasted health text appear in the dev server logs.

---

## Self-Review

**Spec coverage:**
- Pronoun column + migration → Task 1. ✓
- Profil panel (display name + pronoun) → Tasks 2, 4, 5. ✓
- Kontoinställningar (email + password change + logout) → Tasks 3, 4, 5. ✓
- Password change re-verifies current password → Task 4 (`signInWithPassword` before `updateUser`). ✓
- Samtycke policy link, all states → Task 5 Step 3 (link sits after the `{#if}` block, so it renders for every state). ✓
- Read-only policy page outside `(app)` → Task 6. ✓
- `load` returns display_name/pronoun → Task 4 Step 2. ✓
- Zero-rows guard on profile update → Task 2 (`updateProfile`). ✓
- Out of scope (prompts untouched, OAuth-only users) → no tasks, as intended. ✓

**Placeholder scan:** No TBD/TODO; every code step contains full code. ✓

**Type consistency:** `normalizeProfileInput` returns `{ ok, value }`/`{ ok, error }`; `updateProfile` takes `ProfileUpdate` (`display_name`, `pronoun`) and returns `{ ok: boolean }`; action maps these. `validatePasswordChange` takes `{ currentPassword, newPassword, confirmPassword }`. Form field names (`display_name`, `pronoun`, `current_password`, `new_password`, `confirm_password`) match between the svelte form (Task 5) and the actions (Task 4). `ok` discriminants (`profileSaved`, `passwordChanged`) match between actions and the UI checks. ✓
