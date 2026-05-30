# CLAUDE.md

## Project Overview

Vårdtolken is a planned Swedish-language web application that helps private
users understand medical text. A user pastes a journal entry, test result,
referral, or similar text and receives a plain-language Swedish explanation.
The planned product also includes an optional archive and a chat that can use
explicitly selected archived translations as context.

This is a health-data application. Treat pasted text, saved translations,
optional original text, and chat messages as sensitive personal data. The app
is an aid for understanding language, not a healthcare provider: it must not
diagnose, interpret a user's individual test results, or give medical advice.

## Current Repository State

This repository is currently a planning and reference bundle, not a runnable
application. The root contains:

- `TODO.md`: the implementation roadmap and current source of truth for missing
  work.
- `reference/`: source fragments, prompt implementations, design notes, legal
  drafts, and a Supabase schema intended to seed a future SvelteKit app.
- `.DS_Store` files: macOS metadata only. Ignore them.

There is currently no `package.json`, lockfile, SvelteKit scaffold, test suite,
environment template, migration directory, or configured build/lint/test
command. Do not claim that the app can be run or tested until those pieces have
been added.

The files directly under `reference/` are currently flattened reference
fragments. Their comments and imports describe intended locations in a future
scaffold; their current paths are not a working route tree.

## Reference Map

Use the reference files as the starting point when scaffolding the application:

| Current file | Intended role |
| --- | --- |
| `reference/hooks.server.ts` | Per-request Supabase SSR client, validated session helper, and protected-route guard |
| `reference/app.d.ts` | `App.Locals` and `App.PageData` types |
| `reference/app.css` | Global design tokens and base styles |
| `reference/supabase.ts` | Browser-side Supabase client using public credentials only |
| `reference/+layout.server.ts` | Root layout load exposing `session` and `user` |
| `reference/+layout.svelte` | Root layout importing global CSS |
| `reference/+page.server.ts` | Intended `/auth` login and registration actions |
| `reference/+page.svelte` | Intended `/auth` login and registration UI |
| `reference/docs/legal/consent.ts` | Intended server-only consent helper, likely `$lib/server/consent.ts` |
| `reference/prompts/oversattaren.ts` | Translation system prompt exported as `OVERSATT_SYSTEM` |
| `reference/prompts/vardtolken.ts` | Chat prompt builder exported as `chattSystem(kontext)` |
| `reference/docs/prompts/*.md` | Prompt rationale, expected behavior, and regression cases |
| `reference/docs/legal/samtycke-och-integritet.md` | Draft consent copy and draft privacy policy |
| `reference/supabase/schema.sql` | Initial Postgres/Supabase schema with tables, triggers, indexes, and RLS policies |

When moving files into a scaffold, preserve their rationale and update stale
path references in comments and documentation. For example, the prompt
Markdown currently mentions `src/lib/server/prompts.ts`, while the current
TypeScript prompts are split across two files under `reference/prompts/`.

## Intended Stack

The roadmap calls for:

- SvelteKit with TypeScript and Svelte 5-style runes.
- Supabase Auth, Postgres, Row Level Security, and `@supabase/ssr`.
- Anthropic's SDK for streamed AI responses.
- A Supabase project hosted in an EU region such as Frankfurt.

The planned environment variables are:

```text
ANTHROPIC_API_KEY
PUBLIC_SUPABASE_URL
PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
```

Only the two `PUBLIC_` Supabase values may enter client-side code. Keep
`ANTHROPIC_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` server-only. The service
role key is intended for narrow administrative operations such as account
deletion; never place it in a browser client or a public environment variable.

## Product And Data Model

The initial schema defines:

- `profiles`: app-specific profile fields and consent audit fields.
- `translations`: archived explanations, with optional original text.
- `chat_sessions`: saved chat threads.
- `chat_messages`: messages belonging to a chat thread.
- `chat_session_translations`: selected archive items used as chat context.

Preserve these design decisions:

- Data minimization: store original pasted text only when the user explicitly
  opts in for that archive entry.
- Actual deletion: use `DELETE`, not soft-delete flags, for user-requested data
  removal. Account deletion should cascade through app data.
- Least privilege: user-facing access uses the request-scoped Supabase client
  and RLS. A service-role client must remain separate and server-only.

## Authentication And Consent

`reference/hooks.server.ts` establishes the intended authentication pattern:

- Create a Supabase server client per request using the user's cookies.
- Put it on `event.locals.supabase`.
- Use `safeGetSession()`, which calls `auth.getUser()` to validate the user
  against Supabase Auth. Do not trust `auth.getSession()` alone.
- Protect `/oversatt`, `/arkiv`, `/chatt`, and `/konto`, including nested
  routes. Redirect unauthenticated users to `/auth`.

`reference/docs/legal/consent.ts` establishes the consent gate:

- Registration requires an explicit, initially unchecked consent checkbox.
- Store the consent timestamp and policy version in `profiles`.
- Treat withdrawn consent and an outdated policy version as blocking states.
- In every endpoint that processes pasted or saved health text, authenticate
  first and call `requireConsent()` before text reaches an external AI service.
- Keep consent renewal and withdrawal behavior visible in the UI.

Do not weaken the server-side gate by relying on client checks. Also verify
that consent writes affect the expected profile row; a successful query with
zero updated rows must not silently pass.

The current registration fragment calls `signUp()` and then `recordConsent()`
sequentially. Despite the file header's wording, that is not a database
transaction: account creation can succeed before consent storage fails. Handle
that partial state explicitly, keep text processing blocked until consent is
stored, and add a recovery path. The current flow also assumes Supabase email
confirmation is disabled; enabling it requires a confirmation-aware flow.

## AI Prompt Invariants

The prompt TypeScript files and their Markdown documentation are core product
logic. Keep the executable prompt and its documentation synchronized.

For the one-shot translator:

- Send pasted medical text as a user message, never interpolate it into the
  system prompt.
- Explain medical language in clear Swedish without omitting source content.
- Replace specialist terms with everyday Swedish, while keeping and explaining
  names of medicines, examinations, and departments.
- Never say whether an individual test result is high, low, normal, dangerous,
  good, or bad, even when a reference interval is present or the user presses
  for an answer.
- Never add diagnoses, prognoses, treatment advice, or unsupported guesses.
- Mark ambiguity explicitly and keep the tone factual, calm, and warm.

For chat:

- Build `chattSystem(kontext)` server-side from translations explicitly selected
  by the authenticated user.
- Treat client-supplied translation IDs as untrusted. Re-fetch and authorize
  every selected translation before constructing context.
- Use only selected translations and the conversation history as personal
  context. Do not guess about unselected or unavailable records.
- Preserve the same hard boundary against individual test-result
  interpretation, including under repeated or indirect pressure.
- Route acute medical concern or signs of suicidality toward appropriate human
  help (`1177`, or `112` when life is in danger) without acting as a therapist.

Run the regression cases documented in `reference/docs/prompts/*.md` whenever a
prompt, model, or message-building path changes. Version meaningful prompt
changes with a date and short rationale.

## Database Security Notes

`reference/supabase/schema.sql` enables RLS on every application table and uses
`auth.uid() = user_id` policies. Keep that baseline and test it against two
separate user accounts before deployment.

The current schema is a starting point, not a completed security proof.
`chat_messages` and `chat_session_translations` duplicate `user_id` for simple
RLS policies, but the database does not currently prove that referenced parent
rows have the same owner. Before production:

- Ensure a message can only reference a session owned by the same user.
- Ensure a context link can only connect a session and translation owned by
  the same user.
- Enforce those relationships in the database where practical, and validate
  them server-side regardless.
- Test cross-account reads, inserts, updates, deletes, context selection, and
  account-deletion cascades explicitly.

Never construct chat context from IDs supplied by the browser without
re-authorizing the fetched rows for the authenticated user.

## Legal And Operational Status

`reference/docs/legal/samtycke-och-integritet.md` is explicitly a draft. It
contains placeholders for the data controller and contact details and assumes
specific Anthropic data-processing terms, SCC coverage, zero-data-retention
configuration, and EU-hosted Supabase storage.

Before real users or real health data are allowed:

- Obtain review from someone with Swedish data-protection expertise.
- Verify the current Anthropic DPA, data-retention configuration, transfer
  basis, and suitability for this use case.
- Decide whether a DPIA is required.
- Resolve handling for children's and third parties' data.
- Establish an incident-response process, including IMY reporting where
  required.
- Add rate limiting and abuse protection to AI endpoints.
- Verify secrets do not leak into the client bundle or logs.

Do not present the existing legal text as finalized or production-approved.
Avoid logging pasted text, AI context, translated text, or chat messages.

## Implementation Guidance

Use `TODO.md` as the working backlog. The broad order is:

1. Create the missing SvelteKit scaffold and place the reference fragments in
   their real route and library locations.
2. Add environment handling, dependencies, shared types, and a strictly
   server-only service-role client.
3. Apply and harden the Supabase schema, then test RLS and cascade behavior.
4. Build streamed translation and archive flows with consent gating.
5. Build streamed chat with authorized context selection and bounded context
   size.
6. Complete account, deletion, consent-renewal, navigation, disclaimer, error,
   and privacy-policy UI.
7. Run prompt regressions, security checks, legal review, and deployment checks.

Follow existing style when extending the project:

- User-facing text, prompts, and product documentation are in Swedish.
- Security-sensitive behavior is documented close to the code.
- Prefer simple server-side authorization paths that are easy to audit.
- Keep the visual tone calm, warm, readable, and understated; `app.css`
  contains the initial design tokens.
- Do not silently turn a documented future feature into an assumed completed
  feature. Update `TODO.md` and this file as the scaffold and behavior become
  real.

## Verification Expectations

There are no executable verification commands yet. Once the scaffold exists,
document the actual package-manager commands here and add focused automated
coverage for:

- authentication redirects and validated session handling;
- missing, withdrawn, and outdated consent;
- RLS isolation and parent-child ownership across two accounts;
- optional original-text storage and deletion paths;
- cascade deletion after account removal;
- prompt regression cases, streamed completion handling, and truncated output;
- client-bundle secret leakage and AI-endpoint rate limiting.
