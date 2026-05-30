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

  it('throws 500 on DB error', async () => {
    const sb = makeSupabase({ updateError: { message: 'connection refused' } });
    await expect(recordConsent(sb, 'u1')).rejects.toMatchObject({ status: 500 });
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

  it('throws 500 on DB error', async () => {
    const sb = makeSupabase({ updateError: { message: 'connection refused' } });
    await expect(withdrawConsent(sb, 'u1')).rejects.toMatchObject({ status: 500 });
  });
});
