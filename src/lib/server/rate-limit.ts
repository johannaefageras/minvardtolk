// =============================================================================
// rate-limit.ts – enkel, granskbar hastighetsbegränsning för AI-endpoints
// =============================================================================
// AI-endpointerna (översättning, chatt) anropar en betald extern tjänst med
// användarens text. Utan tak kan ett konto – av misstag eller med flit – dra
// iväg både kostnad och last. Den här begränsaren sätter ett tak PER ANVÄNDARE.
//
// Medvetet enkel och i minnet: ett fönsterbaserat räkneverk i en Map. Lätt att
// läsa och granska, ingen extra infrastruktur.
//
// BEGRÄNSNING (viktig): tillståndet lever i processminnet. Det räcker för en
// enda instans, men skyddar INTE korrekt över flera instanser bakom en
// lastbalanserare – då behövs ett delat lager (t.ex. Redis/Postgres). Byt ut
// implementationen, inte anropsplatserna, den dagen appen skalas horisontellt.
// =============================================================================

export interface RateWindow {
  /** Hur många förfrågningar som tillåts inom fönstret. */
  limit: number;
  /** Fönstrets längd i millisekunder. */
  windowMs: number;
}

export interface RateResult {
  allowed: boolean;
  /** Sekunder tills det tidigaste blockerande fönstret nollställs. */
  retryAfterSec: number;
}

interface Counter {
  count: number;
  resetAt: number;
}

const store = new Map<string, Counter>();
let lastSweep = 0;
const SWEEP_INTERVAL_MS = 60_000;

// Rensar utgångna räknare så Mapen inte växer obegränsat. Körs sällan (lat).
function sweep(now: number): void {
  if (now - lastSweep < SWEEP_INTERVAL_MS) return;
  lastSweep = now;
  for (const [k, c] of store) {
    if (c.resetAt <= now) store.delete(k);
  }
}

/**
 * Räknar en förfrågan mot ett eller flera fönster (t.ex. per minut OCH per
 * timme). Returnerar allowed=false utan att förbruka kvot om något fönster är
 * fullt – så ett blockerat anrop inte äter av övriga fönster.
 *
 * @param key     Unik nyckel, normalt `endpoint:userId`.
 * @param windows Ett eller flera fönster som alla måste rymma förfrågan.
 * @param now     Injekterbar tid (för test). Standard: Date.now().
 */
export function rateLimit(key: string, windows: RateWindow[], now: number = Date.now()): RateResult {
  sweep(now);

  // Pass 1: hämta/förnya räknare och avgör om något fönster redan är fullt.
  const counters = windows.map((w) => {
    const k = `${key}|${w.windowMs}`;
    let c = store.get(k);
    if (!c || c.resetAt <= now) {
      c = { count: 0, resetAt: now + w.windowMs };
      store.set(k, c);
    }
    return { c, w };
  });

  const blocking = counters.find(({ c, w }) => c.count >= w.limit);
  if (blocking) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((blocking.c.resetAt - now) / 1000))
    };
  }

  // Pass 2: alla fönster rymmer förfrågan – förbruka kvot i samtliga.
  for (const { c } of counters) c.count++;
  return { allowed: true, retryAfterSec: 0 };
}

/** Endast för test: nollställ allt internt tillstånd. */
export function resetRateLimitStore(): void {
  store.clear();
  lastSweep = 0;
}
