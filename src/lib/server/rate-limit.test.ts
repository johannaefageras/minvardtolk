import { describe, it, expect, beforeEach } from 'vitest';
import { rateLimit, resetRateLimitStore } from './rate-limit';

const MIN = 60_000;

describe('rateLimit', () => {
  beforeEach(() => resetRateLimitStore());

  it('tillåter förfrågningar upp till gränsen', () => {
    const w = [{ limit: 3, windowMs: MIN }];
    for (let i = 0; i < 3; i++) {
      expect(rateLimit('u1', w, 1000).allowed).toBe(true);
    }
  });

  it('blockerar när gränsen nåtts, med retryAfter > 0', () => {
    const w = [{ limit: 2, windowMs: MIN }];
    rateLimit('u1', w, 1000);
    rateLimit('u1', w, 1000);
    const r = rateLimit('u1', w, 1000);
    expect(r.allowed).toBe(false);
    expect(r.retryAfterSec).toBeGreaterThan(0);
  });

  it('släpper igenom igen när fönstret löpt ut', () => {
    const w = [{ limit: 1, windowMs: MIN }];
    expect(rateLimit('u1', w, 1000).allowed).toBe(true);
    expect(rateLimit('u1', w, 2000).allowed).toBe(false);
    // Efter att fönstret passerat (>60s senare) ska kvoten vara nollställd.
    expect(rateLimit('u1', w, 1000 + MIN + 1).allowed).toBe(true);
  });

  it('håller isär olika användare', () => {
    const w = [{ limit: 1, windowMs: MIN }];
    expect(rateLimit('u1', w, 1000).allowed).toBe(true);
    expect(rateLimit('u2', w, 1000).allowed).toBe(true);
    expect(rateLimit('u1', w, 1000).allowed).toBe(false);
  });

  it('ett blockerande fönster förbrukar inte kvot i övriga fönster', () => {
    // Minutfönstret är fullt men timfönstret har gott om kvar; när minuten
    // nollställts ska timkvoten inte ha tickat ner av de blockerade anropen.
    const w = [
      { limit: 2, windowMs: MIN },
      { limit: 100, windowMs: 60 * MIN }
    ];
    rateLimit('u1', w, 1000); // 1
    rateLimit('u1', w, 1000); // 2
    rateLimit('u1', w, 1000); // blockerat av minutfönstret
    rateLimit('u1', w, 1000); // blockerat igen

    // Ny minut: timfönstret ska bara ha räknat de två tillåtna hittills.
    const r = rateLimit('u1', w, 1000 + MIN + 1);
    expect(r.allowed).toBe(true);
  });
});
