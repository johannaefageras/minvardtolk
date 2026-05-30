// =============================================================================
// oversatt/translate/+server.ts – strömmad översättning (server-only)
// =============================================================================
// Tar emot inklistrad vårdtext, kör den genom Vårdtolkens översättarprompt och
// strömmar tillbaka svaret som ren text.
//
// Säkerhetsordning (får inte kastas om):
//   1. Autentisera (safeGetSession → validerad mot Auth-servern).
//   2. Hastighetsbegränsa per användare – billigt avslag före DB och AI.
//   3. requireConsent() – ingen text når en extern AI utan giltigt samtycke.
//   4. Validera och längdbegränsa indata.
//   5. Skicka texten som ett USER-meddelande, ALDRIG i systemprompten – data
//      hålls skild från instruktion.
//
// Loggar varken den inklistrade texten eller svaret: det är hälsodata.
// =============================================================================

import type { RequestHandler } from './$types';
import { error } from '@sveltejs/kit';
import { ANTHROPIC_API_KEY } from '$env/static/private';
import Anthropic from '@anthropic-ai/sdk';
import { requireConsent } from '$lib/server/consent';
import { rateLimit } from '$lib/server/rate-limit';
import { OVERSATT_SYSTEM } from '$lib/server/prompts/oversattaren';

// Modellval: översättning prioriterar kvalitet före hastighet (se prompt-doc),
// men behöver inte den dyraste modellen för varje anrop. Sonnet är en medveten
// balans; byt till en Opus-modell här om svarskvaliteten kräver det.
const MODEL = 'claude-sonnet-4-6';
const MAX_TOKENS = 4096;
// Tak för indata: skyddar mot enorma payloads och håller kostnad/latens nere.
const MAX_INPUT_CHARS = 20_000;
// Hastighetsgräns per användare. Översättning är tyngre (långa svar), så taket
// hålls lågt per minut, med ett dagligt tak mot långsam men ihållande missbruk.
const RATE_WINDOWS = [
  { limit: 8, windowMs: 60_000 },
  { limit: 100, windowMs: 24 * 60 * 60_000 }
];

export const POST: RequestHandler = async ({ request, locals }) => {
  // 1. Autentisera.
  const { user } = await locals.safeGetSession();
  if (!user) {
    throw error(401, 'Du behöver vara inloggad för att använda Vårdtolken.');
  }

  // 2. Hastighetsbegränsa – före DB-läsning och AI-anrop.
  const limit = rateLimit(`translate:${user.id}`, RATE_WINDOWS);
  if (!limit.allowed) {
    throw error(429, `För många översättningar just nu. Försök igen om ${limit.retryAfterSec} sekunder.`);
  }

  // 3. Samtyckesgrind – före extern AI.
  await requireConsent(locals.supabase, user.id);

  // 4. Validera indata.
  const body = await request.json().catch(() => null);
  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  if (!text) {
    throw error(400, 'Klistra in en text att översätta.');
  }
  if (text.length > MAX_INPUT_CHARS) {
    throw error(413, 'Texten är för lång. Dela gärna upp den i mindre delar.');
  }

  const client = new Anthropic({ apiKey: ANTHROPIC_API_KEY });

  // 4. Texten som USER-meddelande. Systemprompten är ren instruktion.
  let aiStream: Awaited<ReturnType<typeof client.messages.create>>;
  try {
    aiStream = await client.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: OVERSATT_SYSTEM,
      messages: [{ role: 'user', content: text }],
      stream: true
    });
  } catch {
    // Inget felmeddelande får läcka inklistrad text eller API-detaljer.
    throw error(502, 'Kunde inte nå översättningstjänsten just nu. Försök igen om en stund.');
  }

  const encoder = new TextEncoder();
  const responseStream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const event of aiStream) {
          if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
      } catch {
        // Avbrott mitt i strömmen: avsluta tyst. Klienten visar det som hunnit
        // komma och kan be användaren försöka igen. Texten loggas inte.
      } finally {
        controller.close();
      }
    }
  });

  return new Response(responseStream, {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'no-store'
    }
  });
};
