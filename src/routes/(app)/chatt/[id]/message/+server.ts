// =============================================================================
// chatt/[id]/message/+server.ts – strömmat chattsvar (server-only)
// =============================================================================
// Kärnan i chatten, och dess känsligaste säkerhetspunkt. Ordning som inte får
// kastas om:
//
//   1. Autentisera (safeGetSession).
//   2. Hastighetsbegränsa per användare – billigt avslag före DB och AI.
//   3. requireConsent() – ingen text till extern AI utan giltigt samtycke.
//   4. Verifiera att SESSIONEN tillhör användaren (RLS-single). En användare får
//      aldrig skriva i någon annans konversation.
//   5. Bygg kontext från de IBOCKADE översättningarna – men lita ALDRIG på
//      klientens id:n. Vi läser de valda id:na ur kopplingstabellen och hämtar
//      sedan översättningarna via den request-scopade klienten, så RLS gör att
//      bara användarens EGNA rader kan komma med. Re-fetch + auktorisering.
//   6. Skicka historik + nytt meddelande som user-meddelanden; den hårda
//      tolkningsgränsen ligger i systemprompten (chattSystem).
//
// Loggar varken meddelanden, kontext eller svar – allt är hälsodata.
// =============================================================================

import type { RequestHandler } from './$types';
import { error } from '@sveltejs/kit';
import { ANTHROPIC_API_KEY } from '$env/static/private';
import Anthropic from '@anthropic-ai/sdk';
import { requireConsent } from '$lib/server/consent';
import { rateLimit } from '$lib/server/rate-limit';
import { chattSystem } from '$lib/server/prompts/vardtolken';

const MODEL = 'claude-sonnet-4-6';
const MAX_TOKENS = 2048;
const MAX_INPUT_CHARS = 4_000;
// Bandbredd på kontext: håller kontextfönstret rimligt. Översättningen är
// viktigare för samtalet än originalet, så originalet trunkeras hårdare.
const MAX_CONTEXT_TRANSLATIONS = 5;
const MAX_ORIGINAL_CHARS = 2_000;
const MAX_HISTORY_MESSAGES = 40;
// Hastighetsgräns per användare. Chatten tillåts vara mer aktiv än översättning
// (ett samtal är många turer), men har ändå ett minut- och dygnstak.
const RATE_WINDOWS = [
  { limit: 20, windowMs: 60_000 },
  { limit: 300, windowMs: 24 * 60 * 60_000 }
];

export const POST: RequestHandler = async ({ params, request, locals }) => {
  // 1. Autentisera.
  const { user } = await locals.safeGetSession();
  if (!user) throw error(401, 'Du behöver vara inloggad.');

  // 2. Hastighetsbegränsa – före DB-läsning och AI-anrop.
  const limit = rateLimit(`chat:${user.id}`, RATE_WINDOWS);
  if (!limit.allowed) {
    throw error(429, `Du skickar meddelanden lite för snabbt. Försök igen om ${limit.retryAfterSec} sekunder.`);
  }

  // 3. Samtyckesgrind.
  await requireConsent(locals.supabase, user.id);

  // 4. Sessionen måste tillhöra användaren (RLS-filtrerat).
  const { data: session, error: sErr } = await locals.supabase
    .from('chat_sessions')
    .select('id')
    .eq('id', params.id)
    .single();
  if (sErr || !session) throw error(404, 'Konversationen hittades inte.');

  // Validera indata.
  const body = await request.json().catch(() => null);
  const content = typeof body?.content === 'string' ? body.content.trim() : '';
  if (!content) throw error(400, 'Skriv ett meddelande.');
  if (content.length > MAX_INPUT_CHARS) {
    throw error(413, 'Meddelandet är för långt. Korta ner det lite.');
  }

  // 4. Bygg kontext från ibockade översättningar – aldrig från klient-id:n.
  const { data: links } = await locals.supabase
    .from('chat_session_translations')
    .select('translation_id')
    .eq('session_id', params.id);
  const ids = (links ?? []).map((l) => l.translation_id).slice(0, MAX_CONTEXT_TRANSLATIONS);

  let kontext = 'Inga översättningar är valda.';
  if (ids.length > 0) {
    // Re-fetch via RLS: bara användarens egna översättningar kan komma med, även
    // om en koppling på något sätt skulle peka på någon annans rad.
    const { data: translations } = await locals.supabase
      .from('translations')
      .select('title, translated_text, original_text, created_at')
      .in('id', ids);

    if (translations && translations.length > 0) {
      kontext = translations
        .map((t) => {
          const date = new Date(t.created_at).toISOString().slice(0, 10);
          const original = t.original_text
            ? `\nORIGINALTEXT:\n${t.original_text.slice(0, MAX_ORIGINAL_CHARS)}`
            : '';
          return `### ${t.title} (sparad ${date})${original}\nÖVERSÄTTNING:\n${t.translated_text}`;
        })
        .join('\n\n');
    }
  }

  // Historik (begränsad för att hålla kontextfönstret nere).
  const { data: history } = await locals.supabase
    .from('chat_messages')
    .select('role, content')
    .eq('session_id', params.id)
    .order('created_at', { ascending: true });
  const prior = (history ?? [])
    .slice(-MAX_HISTORY_MESSAGES)
    .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));
  const firstMessage = prior.length === 0;

  // Spara användarens meddelande innan anropet. session_id är auktoriserat via
  // steg 3 – RLS-policyn på chat_messages kräver dessutom user_id = auth.uid().
  const { error: insErr } = await locals.supabase.from('chat_messages').insert({
    session_id: params.id,
    user_id: user.id,
    role: 'user',
    content
  });
  if (insErr) throw error(500, 'Kunde inte spara meddelandet. Försök igen.');

  const messages = [...prior, { role: 'user' as const, content }];

  const client = new Anthropic({ apiKey: ANTHROPIC_API_KEY });
  let aiStream: Awaited<ReturnType<typeof client.messages.create>>;
  try {
    aiStream = await client.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: chattSystem(kontext),
      messages,
      stream: true
    });
  } catch {
    throw error(502, 'Kunde inte nå chatten just nu. Försök igen om en stund.');
  }

  const encoder = new TextEncoder();
  let assistantText = '';
  const responseStream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const event of aiStream) {
          if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
            assistantText += event.delta.text;
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
      } catch {
        // Avbrott mitt i: spara det som hann komma, be användaren fortsätta.
      } finally {
        controller.close();

        // Persistera assistentsvaret (det som hann genereras).
        if (assistantText.trim()) {
          await locals.supabase.from('chat_messages').insert({
            session_id: params.id,
            user_id: user.id,
            role: 'assistant',
            content: assistantText
          });
        }

        // Sätt en titel från första meddelandet; annars bumpa bara updated_at
        // (touch_updated_at-triggern sätter now() vid update).
        if (firstMessage) {
          await locals.supabase
            .from('chat_sessions')
            .update({ title: content.replace(/\s+/g, ' ').slice(0, 60) })
            .eq('id', params.id);
        } else {
          await locals.supabase
            .from('chat_sessions')
            .update({ updated_at: new Date().toISOString() })
            .eq('id', params.id);
        }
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
