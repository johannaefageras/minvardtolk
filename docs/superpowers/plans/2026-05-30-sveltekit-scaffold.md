# Vårdtolken SvelteKit-scaffold Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the `reference/` planning bundle into a buildable SvelteKit + TypeScript project, relocating each fragment to its real home and fixing three known consent/registration bugs in the process.

**Architecture:** Standard SvelteKit 2 + Svelte 5 (runes) app, Node adapter for Render.com deployment. Supabase SSR for auth (per-request server client + anon-only browser client). Server-only consent gate and prompts under `$lib/server`. Vitest for focused unit tests on consent logic.

**Tech Stack:** SvelteKit 2, Svelte 5, TypeScript, Vite, `@sveltejs/adapter-node`, `@supabase/ssr`, `@supabase/supabase-js`, Vitest.

**Note on git:** The user initializes git themselves later. This plan contains no git commands. Each task ends with a verification checkpoint instead of a commit. Source files under `reference/` are left in place until Task 11 removes them.

---

## File Structure

| File | Responsibility |
| --- | --- |
| `package.json`, `svelte.config.js`, `vite.config.ts`, `tsconfig.json`, `src/app.html` | Project scaffold and build config |
| `.env.example`, `.gitignore` | Env documentation and ignore rules |
| `src/app.css`, `src/app.d.ts` | Global styles and ambient types |
| `src/hooks.server.ts` | Per-request Supabase client + session validation + route guard |
| `src/lib/supabase.ts` | Browser Supabase client (anon only) |
| `src/lib/server/consent.ts` | Server-only consent gate (with zero-rows fix) |
| `src/lib/server/consent.test.ts` | Unit tests for consent logic |
| `src/lib/server/prompts/oversattaren.ts`, `vardtolken.ts` | AI system prompts (server-only) |
| `src/routes/+layout.server.ts`, `+layout.svelte` | Root layout: expose session/user, import global CSS |
| `src/routes/+page.svelte` | Minimal landing placeholder, redirects to `/auth` |
| `src/routes/auth/+page.server.ts`, `+page.svelte` | Login/register actions + UI (consent + email-confirm fixes) |
| `supabase/schema.sql` | DB schema with consent-in-trigger fix |
| `docs/legal/`, `docs/prompts/` | Preserved reference documentation |

---

## Task 1: Project scaffold and build config

**Files:**
- Create: `package.json`
- Create: `svelte.config.js`
- Create: `vite.config.ts`
- Create: `tsconfig.json`
- Create: `src/app.html`

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "vardtolken",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite dev",
    "build": "vite build",
    "preview": "node build",
    "check": "svelte-kit sync && svelte-check --tsconfig ./tsconfig.json",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "devDependencies": {
    "@sveltejs/adapter-node": "^5.2.0",
    "@sveltejs/kit": "^2.8.0",
    "@sveltejs/vite-plugin-svelte": "^4.0.0",
    "@types/node": "^20.0.0",
    "svelte": "^5.1.0",
    "svelte-check": "^4.0.0",
    "typescript": "^5.6.0",
    "vite": "^5.4.0",
    "vitest": "^2.1.0"
  },
  "dependencies": {
    "@supabase/ssr": "^0.5.1",
    "@supabase/supabase-js": "^2.45.0"
  }
}
```

- [ ] **Step 2: Create `svelte.config.js`**

```js
import adapter from '@sveltejs/adapter-node';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
  preprocess: vitePreprocess(),
  kit: {
    adapter: adapter()
  }
};

export default config;
```

- [ ] **Step 3: Create `vite.config.ts`**

```ts
/// <reference types="vitest" />
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [sveltekit()],
  test: {
    include: ['src/**/*.{test,spec}.{js,ts}']
  }
});
```

- [ ] **Step 4: Create `tsconfig.json`**

```json
{
  "extends": "./.svelte-kit/tsconfig.json",
  "compilerOptions": {
    "allowJs": true,
    "checkJs": true,
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "skipLibCheck": true,
    "sourceMap": true,
    "strict": true,
    "moduleResolution": "bundler"
  }
}
```

- [ ] **Step 5: Create `src/app.html`**

```html
<!doctype html>
<html lang="sv">
  <head>
    <meta charset="utf-8" />
    <link rel="icon" href="%sveltekit.assets%/favicon.png" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    %sveltekit.head%
  </head>
  <body data-sveltekit-preload-data="hover">
    <div style="display: contents">%sveltekit.body%</div>
  </body>
</html>
```

- [ ] **Step 6: Install dependencies**

Run: `npm install`
Expected: dependencies install, `node_modules/` and `package-lock.json` created, no errors.

- [ ] **Step 7: Verify SvelteKit sync works**

Run: `npm run check`
Expected: `svelte-kit sync` generates `.svelte-kit/`, then svelte-check runs. It may report errors about missing route files referenced nowhere yet — that's fine at this stage. It must NOT fail on config parsing. (Later tasks make `check` pass clean.)

---

## Task 2: Global files (.gitignore, .env.example, app.css, app.d.ts)

**Files:**
- Create: `.gitignore`
- Create: `.env.example`
- Create: `src/app.css` (content from `reference/app.css`)
- Create: `src/app.d.ts` (content from `reference/app.d.ts`)

- [ ] **Step 1: Create `.gitignore`**

```gitignore
node_modules
/build
/.svelte-kit
/package
.env
.env.*
!.env.example
.DS_Store
```

- [ ] **Step 2: Create `.env.example`**

```text
# Anthropic — server-only. Never expose to the client.
ANTHROPIC_API_KEY=

# Supabase — the two PUBLIC_ values are the only ones allowed in client code.
PUBLIC_SUPABASE_URL=
PUBLIC_SUPABASE_ANON_KEY=

# Supabase service role — server-only, narrow admin use (e.g. account deletion).
# Not used yet in this chunk; documented here so it is never invented ad hoc.
SUPABASE_SERVICE_ROLE_KEY=
```

- [ ] **Step 3: Copy `app.css`**

Run: `cp reference/app.css src/app.css`
Expected: file copied. (Content is the existing design tokens; no edits needed.)

- [ ] **Step 4: Copy `app.d.ts`**

Run: `cp reference/app.d.ts src/app.d.ts`
Expected: file copied verbatim. It declares `App.Locals` (`supabase`, `safeGetSession`) and `App.PageData` (`session`, `user`) — exactly what hooks and layout provide.

- [ ] **Step 5: Verify**

Run: `npm run check`
Expected: no new errors introduced by these files. `app.css`/`app.d.ts` parse cleanly.

---

## Task 3: Browser Supabase client and server hooks

**Files:**
- Create: `src/lib/supabase.ts` (from `reference/supabase.ts`)
- Create: `src/hooks.server.ts` (from `reference/hooks.server.ts`)

- [ ] **Step 1: Copy browser client**

Run: `cp reference/supabase.ts src/lib/supabase.ts`
Expected: file copied verbatim. It uses only `PUBLIC_SUPABASE_URL` / `PUBLIC_SUPABASE_ANON_KEY` via `createBrowserClient`. No edits needed — the import path `$env/static/public` resolves in the scaffold.

- [ ] **Step 2: Copy server hooks**

Run: `cp reference/hooks.server.ts src/hooks.server.ts`
Expected: file copied verbatim. It sets `event.locals.supabase` + `event.locals.safeGetSession()` (which validates via `auth.getUser()`), and guards `['/oversatt', '/arkiv', '/chatt', '/konto']`, redirecting logged-out users to `/auth` and logged-in users away from `/auth`.

- [ ] **Step 3: Verify types resolve**

Run: `npm run check`
Expected: `hooks.server.ts` and `supabase.ts` type-check against `App.Locals`. No errors from these two files.

> **Deviation recorded during execution:**
> - `$env/static/public` produces no exports without a `.env`, so a gitignored
>   local `.env` was created with placeholder PUBLIC values (the user replaces
>   them with real EU Supabase credentials). Without it, both `check` and
>   `vite build` fail.
> - `hooks.server.ts` had an implicit-`any` strict-mode error in its `setAll`
>   cookie callback. Fixed (not preserved) by importing `type CookieOptions`
>   from `@supabase/ssr` and annotating the parameter
>   `(cookiesToSet: { name: string; value: string; options: CookieOptions }[])`.
>   Runtime behavior unchanged.

---

## Task 4: Consent gate with zero-rows fix (TDD)

This is **Fix B**: `recordConsent`/`withdrawConsent` must throw when zero rows are affected, instead of silently succeeding.

**Files:**
- Create: `src/lib/server/consent.test.ts`
- Create: `src/lib/server/consent.ts` (from `reference/docs/legal/consent.ts`, with fix)

- [ ] **Step 1: Write the failing tests**

Create `src/lib/server/consent.test.ts`:

```ts
import { describe, it, expect, vi } from 'vitest';

// We mock @sveltejs/kit's `error` so we can assert on thrown status codes
// without pulling in the full framework runtime.
vi.mock('@sveltejs/kit', () => ({
  error: (status: number, body: unknown) => {
    const e = new Error(typeof body === 'string' ? body : (body as { message?: string }).message) as Error & {
      status: number;
    };
    e.status = status;
    return e;
  }
}));

import {
  getConsentStatus,
  requireConsent,
  recordConsent,
  withdrawConsent,
  CURRENT_POLICY_VERSION
} from './consent';

// Minimal fake of the Supabase query builder for the `profiles` table.
// `selectResult` drives reads; `updateRows` drives the row-count returned by updates.
function makeSupabase(opts: {
  selectResult?: { data: unknown; error: unknown };
  updateRows?: unknown[];
  updateError?: unknown;
}) {
  const builder: Record<string, unknown> = {};
  builder.from = () => builder;
  builder.select = () => builder;
  builder.eq = () => builder;
  builder.single = () =>
    Promise.resolve(opts.selectResult ?? { data: null, error: null });
  // update(...).eq(...).select() resolves to { data: rows, error }
  builder.update = () => ({
    eq: () => ({
      select: () =>
        Promise.resolve({ data: opts.updateRows ?? [], error: opts.updateError ?? null })
    })
  });
  return builder as unknown as import('@supabase/supabase-js').SupabaseClient;
}

describe('getConsentStatus', () => {
  it('reports no consent when never given', async () => {
    const sb = makeSupabase({
      selectResult: {
        data: { consent_given_at: null, consent_withdrawn_at: null, consent_policy_version: null },
        error: null
      }
    });
    const status = await getConsentStatus(sb, 'u1');
    expect(status.hasConsent).toBe(false);
    expect(status.needsRenewal).toBe(false);
  });

  it('reports valid consent when given, not withdrawn, current version', async () => {
    const sb = makeSupabase({
      selectResult: {
        data: {
          consent_given_at: '2026-01-01T00:00:00Z',
          consent_withdrawn_at: null,
          consent_policy_version: CURRENT_POLICY_VERSION
        },
        error: null
      }
    });
    const status = await getConsentStatus(sb, 'u1');
    expect(status.hasConsent).toBe(true);
    expect(status.needsRenewal).toBe(false);
  });

  it('reports no consent when withdrawn', async () => {
    const sb = makeSupabase({
      selectResult: {
        data: {
          consent_given_at: '2026-01-01T00:00:00Z',
          consent_withdrawn_at: '2026-02-01T00:00:00Z',
          consent_policy_version: CURRENT_POLICY_VERSION
        },
        error: null
      }
    });
    const status = await getConsentStatus(sb, 'u1');
    expect(status.hasConsent).toBe(false);
  });

  it('flags renewal when consent is for an outdated policy version', async () => {
    const sb = makeSupabase({
      selectResult: {
        data: {
          consent_given_at: '2026-01-01T00:00:00Z',
          consent_withdrawn_at: null,
          consent_policy_version: '0.9'
        },
        error: null
      }
    });
    const status = await getConsentStatus(sb, 'u1');
    expect(status.hasConsent).toBe(true);
    expect(status.needsRenewal).toBe(true);
  });
});

describe('requireConsent', () => {
  it('throws 403 when consent is missing', async () => {
    const sb = makeSupabase({
      selectResult: {
        data: { consent_given_at: null, consent_withdrawn_at: null, consent_policy_version: null },
        error: null
      }
    });
    await expect(requireConsent(sb, 'u1')).rejects.toMatchObject({ status: 403 });
  });

  it('throws 403 when consent is for an outdated version', async () => {
    const sb = makeSupabase({
      selectResult: {
        data: {
          consent_given_at: '2026-01-01T00:00:00Z',
          consent_withdrawn_at: null,
          consent_policy_version: '0.9'
        },
        error: null
      }
    });
    await expect(requireConsent(sb, 'u1')).rejects.toMatchObject({ status: 403 });
  });

  it('resolves when consent is valid', async () => {
    const sb = makeSupabase({
      selectResult: {
        data: {
          consent_given_at: '2026-01-01T00:00:00Z',
          consent_withdrawn_at: null,
          consent_policy_version: CURRENT_POLICY_VERSION
        },
        error: null
      }
    });
    await expect(requireConsent(sb, 'u1')).resolves.toBeUndefined();
  });
});

describe('recordConsent zero-rows guard', () => {
  it('throws 500 when no profile row is updated', async () => {
    const sb = makeSupabase({ updateRows: [] });
    await expect(recordConsent(sb, 'u1')).rejects.toMatchObject({ status: 500 });
  });

  it('resolves when exactly one row is updated', async () => {
    const sb = makeSupabase({ updateRows: [{ user_id: 'u1' }] });
    await expect(recordConsent(sb, 'u1')).resolves.toBeUndefined();
  });
});

describe('withdrawConsent zero-rows guard', () => {
  it('throws 500 when no profile row is updated', async () => {
    const sb = makeSupabase({ updateRows: [] });
    await expect(withdrawConsent(sb, 'u1')).rejects.toMatchObject({ status: 500 });
  });

  it('resolves when exactly one row is updated', async () => {
    const sb = makeSupabase({ updateRows: [{ user_id: 'u1' }] });
    await expect(withdrawConsent(sb, 'u1')).resolves.toBeUndefined();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm run test`
Expected: FAIL — `./consent` cannot be imported (file does not exist yet).

- [ ] **Step 3: Create `consent.ts` with the zero-rows fix**

Create `src/lib/server/consent.ts`. Start from `reference/docs/legal/consent.ts` verbatim, but change the two mutation functions so the update returns rows and a zero-row result throws. The full file:

```ts
// =============================================================================
// consent.ts – samtyckesgrind (server-side)
// =============================================================================
// Schemat lagrar samtycke, men databasen kan inte tvinga fram att appen
// faktiskt kontrollerar det. Den kontrollen MÅSTE ske i applikationen, och den
// MÅSTE ske server-side – en klientkontroll kan kringgås.
//
// Regeln: ingen behandling av text (översättning eller chatt) får ske utan att
// användaren har ett giltigt, icke-återkallat samtycke. Anropa requireConsent()
// allra först i varje endpoint som behandlar text, innan något skickas till AI.
// =============================================================================

import type { SupabaseClient } from '@supabase/supabase-js';
import { error } from '@sveltejs/kit';

// Höj denna när integritetspolicyn ändras väsentligt. Användare vars sparade
// version är äldre bör behöva lämna förnyat samtycke (se needsRenewedConsent).
export const CURRENT_POLICY_VERSION = '1.0';

export interface ConsentStatus {
  hasConsent: boolean;
  needsRenewal: boolean;
  givenAt: string | null;
  policyVersion: string | null;
}

/**
 * Läser användarens samtyckesstatus ur profiles. Filtrerar implicit på
 * inloggad användare via RLS (klienten skapas per request med användarens
 * session).
 */
export async function getConsentStatus(
  supabase: SupabaseClient,
  userId: string
): Promise<ConsentStatus> {
  const { data, error: dbError } = await supabase
    .from('profiles')
    .select('consent_given_at, consent_withdrawn_at, consent_policy_version')
    .eq('user_id', userId)
    .single();

  if (dbError || !data) {
    return { hasConsent: false, needsRenewal: false, givenAt: null, policyVersion: null };
  }

  const given = data.consent_given_at as string | null;
  const withdrawn = data.consent_withdrawn_at as string | null;
  const version = data.consent_policy_version as string | null;

  // Giltigt samtycke = givet, inte återkallat.
  const hasConsent = Boolean(given) && !withdrawn;

  // Behöver förnyas om man samtyckt till en äldre policyversion.
  const needsRenewal = hasConsent && version !== CURRENT_POLICY_VERSION;

  return { hasConsent, needsRenewal, givenAt: given, policyVersion: version };
}

/**
 * Grind att lägga FÖRST i varje endpoint som behandlar text. Kastar 403 om
 * giltigt samtycke saknas, så att ingen text når AI-tjänsten utan grund.
 */
export async function requireConsent(supabase: SupabaseClient, userId: string): Promise<void> {
  const status = await getConsentStatus(supabase, userId);

  if (!status.hasConsent) {
    throw error(403, {
      message:
        'Du behöver godkänna hur Vårdtolken behandlar din text innan du kan använda tjänsten.'
    });
  }

  if (status.needsRenewal) {
    throw error(403, {
      message:
        'Integritetspolicyn har uppdaterats. Du behöver godkänna den nya versionen innan du fortsätter.'
    });
  }
}

/**
 * Registrerar samtycke. Används för förnyat samtycke (t.ex. ny policyversion)
 * och om ett tidigare återkallat samtycke ges på nytt. Själva registreringen
 * vid kontoskapande sker atomiskt i databastriggern (se schema.sql).
 *
 * Skyddar mot "tyst lyckad" uppdatering: en update som inte matchar någon rad
 * ger inget DB-fel men skriver heller inget. Vi begär därför tillbaka de
 * påverkade raderna och kräver att exakt en rad ändrades.
 */
export async function recordConsent(supabase: SupabaseClient, userId: string): Promise<void> {
  const { data, error: dbError } = await supabase
    .from('profiles')
    .update({
      consent_given_at: new Date().toISOString(),
      consent_policy_version: CURRENT_POLICY_VERSION,
      consent_withdrawn_at: null
    })
    .eq('user_id', userId)
    .select('user_id');

  if (dbError) {
    throw error(500, 'Kunde inte spara samtycket. Försök igen.');
  }
  if (!data || data.length === 0) {
    // Ingen rad matchade – profilen saknas eller id stämmer inte. Får INTE
    // passera tyst, då skulle requireConsent senare blockera utan tydlig orsak.
    throw error(500, 'Kunde inte spara samtycket: ingen profil hittades.');
  }
}

/**
 * Återkallar samtycke. Efter detta vägrar requireConsent ny behandling.
 * Raderar INTE redan sparad data – det är ett separat, uttryckligt val som
 * användaren gör i kontoinställningarna. Samma nollradsskydd som recordConsent.
 */
export async function withdrawConsent(supabase: SupabaseClient, userId: string): Promise<void> {
  const { data, error: dbError } = await supabase
    .from('profiles')
    .update({ consent_withdrawn_at: new Date().toISOString() })
    .eq('user_id', userId)
    .select('user_id');

  if (dbError) {
    throw error(500, 'Kunde inte återkalla samtycket. Försök igen.');
  }
  if (!data || data.length === 0) {
    throw error(500, 'Kunde inte återkalla samtycket: ingen profil hittades.');
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm run test`
Expected: PASS — all consent tests green.

- [ ] **Step 5: Checkpoint**

Run: `npm run check`
Expected: no type errors in `consent.ts` or its test.

---

## Task 5: Relocate AI prompts (server-only)

**Files:**
- Create: `src/lib/server/prompts/oversattaren.ts` (from `reference/prompts/oversattaren.ts`)
- Create: `src/lib/server/prompts/vardtolken.ts` (from `reference/prompts/vardtolken.ts`)

- [ ] **Step 1: Copy the translator prompt**

Run: `cp reference/prompts/oversattaren.ts src/lib/server/prompts/oversattaren.ts`
Expected: file copied verbatim. It exports `OVERSATT_SYSTEM`. Placing it under `$lib/server/` guarantees it cannot be bundled into client code.

- [ ] **Step 2: Copy the chat prompt**

Run: `cp reference/prompts/vardtolken.ts src/lib/server/prompts/vardtolken.ts`
Expected: file copied verbatim. It exports `chattSystem(kontext: string)`.

- [ ] **Step 3: Update stale path references in prompt docs**

Edit `reference/docs/prompts/oversattaren.md` and `reference/docs/prompts/vardtolken.md`: replace any mention of `src/lib/server/prompts.ts` (single file) with the new split locations `src/lib/server/prompts/oversattaren.ts` and `src/lib/server/prompts/vardtolken.ts`. (These docs move to `docs/` in Task 10; fixing the references now keeps them correct through the move.)

- [ ] **Step 4: Verify**

Run: `npm run check`
Expected: prompt files type-check (they are plain string-returning modules; no errors).

---

## Task 6: Database schema with atomic-consent trigger (Fix A, DB side)

**Files:**
- Create: `supabase/schema.sql` (from `reference/supabase/schema.sql`, with trigger edit)

- [ ] **Step 1: Copy the schema**

Run: `cp reference/supabase/schema.sql supabase/schema.sql`
Expected: file copied.

- [ ] **Step 2: Edit `handle_new_user` to write consent atomically**

In `supabase/schema.sql`, find the `handle_new_user` function body:

```sql
begin
  insert into public.profiles (user_id)
  values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
```

Replace it with a version that reads consent from the new user's metadata, so account creation and consent storage happen in one operation:

```sql
begin
  -- Samtycket skickas som signUp-metadata och skrivs här, atomiskt med att
  -- profilraden skapas. Då kan ett konto aldrig existera utan att samtycket
  -- (om det gavs) lagrats i samma steg. consent_* förblir null om metadata
  -- saknar 'consent' = 'true'.
  insert into public.profiles (user_id, consent_given_at, consent_policy_version)
  values (
    new.id,
    case when new.raw_user_meta_data->>'consent' = 'true' then now() end,
    case when new.raw_user_meta_data->>'consent' = 'true'
         then new.raw_user_meta_data->>'policy_version' end
  )
  on conflict (user_id) do nothing;
  return new;
end;
```

- [ ] **Step 3: Add a comment near the trigger documenting the metadata contract**

Immediately above the `create or replace function public.handle_new_user()` line, add:

```sql
-- OBS: Förlitar sig på att registreringen skickar { consent: 'true',
-- policy_version: '<version>' } som raw_user_meta_data. Appen validerar
-- samtyckeskryssrutan server-side INNAN signUp och sätter metadatan där –
-- en rå klientflagga litas aldrig på (se routes/auth/+page.server.ts).
```

- [ ] **Step 4: Verify SQL is internally consistent**

This is a manual read-through (no SQL engine in the build). Confirm:
- `profiles` has columns `consent_given_at`, `consent_policy_version` (it does, from the table definition).
- The `case` expressions have no `else` (NULL by default) — correct.
- No other part of the file referenced the old single-column insert.

Expected: schema reads consistently; the trigger now populates consent on insert.

---

## Task 7: Auth route — server actions with Fix A (app side) and Fix C

**Files:**
- Create: `src/routes/auth/+page.server.ts` (from `reference/+page.server.ts`, with fixes)

- [ ] **Step 1: Create `auth/+page.server.ts` with consent-metadata and email-confirm-safe flow**

Create `src/routes/auth/+page.server.ts`. Based on `reference/+page.server.ts`, with two changes in `register`: pass consent as signUp metadata (Fix A), and branch on whether a session was returned instead of blindly redirecting (Fix C). Full file:

```ts
// =============================================================================
// auth/+page.server.ts – server actions för logga in & registrera
// =============================================================================
// Två actions: ?/login och ?/register.
//
// Samtycke (Fix A): kryssrutan valideras server-side, och samtycket skickas
// sedan som signUp-metadata. Databastriggern handle_new_user skriver samtycket
// atomiskt när kontot skapas – inget sekventiellt recordConsent-anrop som kan
// lämna ett konto utan samtycke.
//
// E-postbekräftelse (Fix C): flödet antar att bekräftelse är AV (signUp ger en
// session direkt), men om ingen session returneras – vilket händer om
// bekräftelse är PÅ – studsar vi inte in i en skyddad rutt, utan visar ett
// tydligt "kolla din e-post"-tillstånd.
// =============================================================================

import { fail, redirect } from '@sveltejs/kit';
import type { Actions } from './$types';
import { CURRENT_POLICY_VERSION } from '$lib/server/consent';

export const actions: Actions = {
  // ---- Logga in -----------------------------------------------------------
  login: async ({ request, locals }) => {
    const form = await request.formData();
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');

    if (!email || !password) {
      return fail(400, { mode: 'login', email, error: 'Fyll i e-post och lösenord.' });
    }

    const { error } = await locals.supabase.auth.signInWithPassword({ email, password });

    if (error) {
      // Medvetet vagt felmeddelande – avslöja inte om e-posten finns.
      return fail(400, { mode: 'login', email, error: 'Fel e-post eller lösenord.' });
    }

    throw redirect(303, '/oversatt');
  },

  // ---- Registrera ---------------------------------------------------------
  register: async ({ request, locals }) => {
    const form = await request.formData();
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');
    const consent = form.get('consent') === 'on';

    if (!email || !password) {
      return fail(400, { mode: 'register', email, error: 'Fyll i e-post och lösenord.' });
    }
    if (password.length < 8) {
      return fail(400, { mode: 'register', email, error: 'Lösenordet behöver vara minst 8 tecken.' });
    }
    // Samtycket är rättslig grund för att behandla hälsodata. Utan det – inget konto.
    if (!consent) {
      return fail(400, {
        mode: 'register',
        email,
        error: 'Du behöver godkänna hur Vårdtolken behandlar din text för att skapa ett konto.'
      });
    }

    // Fix A: skicka samtycket som metadata. Triggern skriver det atomiskt med
    // profilraden. Metadatan sätts här server-side, först efter att kryssrutan
    // validerats – en rå klientflagga litas aldrig på.
    const { data, error } = await locals.supabase.auth.signUp({
      email,
      password,
      options: {
        data: { consent: 'true', policy_version: CURRENT_POLICY_VERSION }
      }
    });

    if (error || !data.user) {
      return fail(400, {
        mode: 'register',
        email,
        error: 'Kunde inte skapa kontot. E-posten kan redan vara registrerad.'
      });
    }

    // Fix C: om bekräftelse är AV ger signUp en session direkt → in i appen.
    // Om ingen session finns (bekräftelse PÅ) studsar vi inte in i en skyddad
    // rutt, utan visar ett tydligt bekräftelse-tillstånd.
    if (data.session) {
      throw redirect(303, '/oversatt');
    }

    return {
      mode: 'register' as const,
      email,
      awaitingConfirmation: true
    };
  }
};
```

- [ ] **Step 2: Verify types resolve**

Run: `npm run check`
Expected: `auth/+page.server.ts` type-checks. The `./$types` import resolves after `svelte-kit sync` (run automatically by `check`). No errors.

---

## Task 8: Auth route UI (with confirmation state)

**Files:**
- Create: `src/routes/auth/+page.svelte` (from `reference/+page.svelte`, with confirmation message)

- [ ] **Step 1: Copy the auth page UI**

Run: `cp reference/+page.svelte src/routes/auth/+page.svelte`
Expected: file copied (login/register tabs, consent block, styles).

- [ ] **Step 2: Render the awaiting-confirmation state**

In `src/routes/auth/+page.svelte`, the `form` prop can now carry `awaitingConfirmation` (from Fix C). Add a calm confirmation message. Find this block near the top of the markup:

```svelte
    {#if form?.error}
      <p class="error" role="alert">{form.error}</p>
    {/if}
```

Replace it with:

```svelte
    {#if form?.error}
      <p class="error" role="alert">{form.error}</p>
    {/if}

    {#if form?.awaitingConfirmation}
      <p class="notice" role="status">
        Nästan klart. Vi har skickat ett bekräftelsemejl till {form.email}. Öppna länken
        i mejlet för att aktivera ditt konto, så kan du logga in här.
      </p>
    {/if}
```

- [ ] **Step 3: Add styling for the notice**

In the `<style>` block of `src/routes/auth/+page.svelte`, after the `.error { ... }` rule, add:

```css
  .notice {
    background: var(--vt-accent-soft);
    color: var(--vt-ink);
    border: 1px solid var(--vt-accent);
    border-radius: calc(var(--vt-radius) * 0.5);
    padding: 0.65rem 0.8rem;
    margin: 0 0 1rem;
    font-size: 0.9rem;
    line-height: 1.5;
  }
```

- [ ] **Step 4: Verify**

Run: `npm run check`
Expected: the component type-checks. `form?.awaitingConfirmation` and `form?.email` are valid because the `register` action's return type includes them (svelte-check infers `ActionData` from the action).

---

## Task 9: Root layout and landing placeholder

**Files:**
- Create: `src/routes/+layout.server.ts` (from `reference/+layout.server.ts`)
- Create: `src/routes/+layout.svelte` (from `reference/+layout.svelte`)
- Create: `src/routes/+page.svelte` (new minimal placeholder)

- [ ] **Step 1: Copy the layout server load**

Run: `cp reference/+layout.server.ts src/routes/+layout.server.ts`
Expected: file copied verbatim. It returns `{ session, user }` from `safeGetSession()`.

- [ ] **Step 2: Copy the layout component**

Run: `cp reference/+layout.svelte src/routes/+layout.svelte`
Expected: file copied verbatim (imports global `app.css`).

- [ ] **Step 3: Verify the layout imports `app.css` from the right place**

Read `src/routes/+layout.svelte`. Confirm the CSS import resolves to the relocated stylesheet (`../app.css` or `$lib`-relative as written). If the original referenced a path that no longer exists, update it to `import '../app.css';`.
Expected: import points at `src/app.css`.

- [ ] **Step 4: Create the landing placeholder**

Create `src/routes/+page.svelte`:

```svelte
<script lang="ts">
  // Minimal platshållare för roten. Den riktiga landningssidan är framtida
  // arbete (se TODO.md, "Sidor & navigation"). Tills vidare skickar vi
  // besökaren vidare till inloggning/registrering.
  import { goto } from '$app/navigation';
  import { onMount } from 'svelte';

  onMount(() => {
    goto('/auth', { replaceState: true });
  });
</script>

<svelte:head>
  <title>Vårdtolken</title>
</svelte:head>

<main class="placeholder">
  <p>Tar dig vidare till Vårdtolken…</p>
  <p><a href="/auth">Fortsätt till inloggning</a></p>
</main>

<style>
  .placeholder {
    min-height: 100dvh;
    display: grid;
    place-items: center;
    text-align: center;
    gap: 0.5rem;
    color: var(--vt-ink-soft);
  }
</style>
```

- [ ] **Step 5: Verify**

Run: `npm run check`
Expected: clean. All routes now resolve; no missing-module or type errors.

---

## Task 10: Preserve documentation in `docs/`

**Files:**
- Create: `docs/legal/samtycke-och-integritet.md`
- Create: `docs/prompts/oversattaren.md`
- Create: `docs/prompts/vardtolken.md`

- [ ] **Step 1: Move the legal draft**

Run: `cp reference/docs/legal/samtycke-och-integritet.md docs/legal/samtycke-och-integritet.md`
Expected: file copied. (Content unchanged — it is still a draft; `/integritet` page is future work.)

- [ ] **Step 2: Move the prompt docs (with the path fixes from Task 5)**

Run: `cp reference/docs/prompts/oversattaren.md docs/prompts/oversattaren.md && cp reference/docs/prompts/vardtolken.md docs/prompts/vardtolken.md`
Expected: files copied, carrying the corrected `$lib/server/prompts/...` references from Task 5 Step 3.

- [ ] **Step 3: Verify**

Run: `ls docs/legal docs/prompts`
Expected: all three markdown files present under `docs/`.

---

## Task 11: Remove the now-relocated `reference/` tree and final verification

**Files:**
- Delete: `reference/` (every fragment now lives in its real home)

- [ ] **Step 1: Confirm every reference file has a relocated counterpart**

Manually map each `reference/` file to its new location (Tasks 2–10). Confirm none is unaccounted for:
- `app.css`, `app.d.ts`, `supabase.ts`, `hooks.server.ts` → `src/...`
- `+layout.server.ts`, `+layout.svelte`, `+page.server.ts`, `+page.svelte` → `src/routes/...`
- `prompts/*` → `src/lib/server/prompts/`
- `docs/legal/consent.ts` → `src/lib/server/consent.ts`
- `docs/legal/*.md`, `docs/prompts/*.md` → `docs/...`
- `supabase/schema.sql` → `supabase/schema.sql`

Expected: every file accounted for.

- [ ] **Step 2: Remove the reference tree**

Run: `rm -rf reference`
Expected: directory removed. (User has not committed yet; this is a working-tree change they can review/revert.)

- [ ] **Step 3: Full type-check**

Run: `npm run check`
Expected: PASS, zero errors.

- [ ] **Step 4: Full test run**

Run: `npm run test`
Expected: PASS, all consent tests green.

- [ ] **Step 5: Production build**

Run: `npm run build`
Expected: build succeeds; `build/` directory created by adapter-node.

- [ ] **Step 6: Verify no secrets leaked into the client bundle**

Run: `grep -rln -e "ANTHROPIC_API_KEY" -e "SERVICE_ROLE" -e "service_role" .svelte-kit/output/client build/client 2>/dev/null || echo "CLEAN"`
Expected: `CLEAN` (no matches). Confirms server-only secrets did not reach the client bundle. (Nothing references these yet, but this guard belongs in the workflow from the start.)

---

## Handoff: live verification (requires the user)

These steps need credentials/infrastructure only the user can provide. Document them for the user; do not attempt them autonomously:

1. Create a Supabase project in an EU region (e.g. Frankfurt).
2. Run `supabase/schema.sql` in the Supabase SQL editor.
3. Copy `.env.example` to `.env` and fill `PUBLIC_SUPABASE_URL` + `PUBLIC_SUPABASE_ANON_KEY` (and `ANTHROPIC_API_KEY` / `SUPABASE_SERVICE_ROLE_KEY` when later features need them).
4. Run `npm run dev`, then verify:
   - Register with the consent box **unchecked** → rejected with the Swedish error.
   - Register with the consent box **checked** → lands in the app (or shows the confirmation notice if email confirmation is enabled in Supabase).
   - In Supabase, confirm the new `profiles` row has `consent_given_at` and `consent_policy_version` populated.
   - Log out / log in works.
5. Render.com deploy (when ready): web service in an EU region, build command `npm install && npm run build`, start command `node build`, with the four env vars set in Render's dashboard.

---

## Self-Review notes

- **Spec coverage:** Structure (Task 1–2, 9), browser client + hooks (Task 3), Fix B + tests (Task 4), prompts relocation (Task 5), Fix A DB side (Task 6), Fix A app side + Fix C (Task 7–8), docs (Task 10), reference cleanup + build/leak verification (Task 11), live-run handoff (final section). Deferred items (protected routes, admin client, RLS parent-child hardening, AI endpoints) are intentionally absent.
- **Type consistency:** `CURRENT_POLICY_VERSION` exported from `consent.ts` (Task 4) and imported in `auth/+page.server.ts` (Task 7). The `register` action's return shape (`awaitingConfirmation`, `email`, `mode`) matches the `+page.svelte` usage (Task 8). `recordConsent`/`withdrawConsent` signatures unchanged from reference; only internals add the `.select()` + row check.
- **No placeholders:** every code step contains full file or exact edit content.
