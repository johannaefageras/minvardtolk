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
