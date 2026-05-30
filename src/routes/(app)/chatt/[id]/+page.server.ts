// =============================================================================
// chatt/[id]/+page.server.ts – en konversation: meddelanden + vald kontext
// =============================================================================
// load hämtar sessionen (RLS-single → 404 om den inte är användarens),
// meddelandena, arkivet (för kontextväljaren) och vilka översättningar som är
// ibockade just nu.
//
// setContext synkar de ibockade översättningarna. Klientens id:n auktoriseras
// server-side: vi behåller bara de id:n som faktiskt tillhör användaren (RLS),
// så en manipulerad förfrågan inte kan koppla in någon annans översättning som
// kontext. Detta är gränsen databasen inte själv bevisar (se CLAUDE.md).
// =============================================================================

import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals }) => {
  const { data: session, error: sErr } = await locals.supabase
    .from('chat_sessions')
    .select('id, title')
    .eq('id', params.id)
    .single();
  if (sErr || !session) throw error(404, 'Konversationen hittades inte.');

  const { data: messages } = await locals.supabase
    .from('chat_messages')
    .select('role, content, created_at')
    .eq('session_id', params.id)
    .order('created_at', { ascending: true });

  const { data: archive } = await locals.supabase
    .from('translations')
    .select('id, title, created_at')
    .order('created_at', { ascending: false });

  const { data: links } = await locals.supabase
    .from('chat_session_translations')
    .select('translation_id')
    .eq('session_id', params.id);

  return {
    session,
    messages: messages ?? [],
    archive: archive ?? [],
    selectedIds: (links ?? []).map((l) => l.translation_id)
  };
};

export const actions: Actions = {
  setContext: async ({ params, request, locals }) => {
    const { user } = await locals.safeGetSession();
    if (!user) return fail(401, { contextError: 'Du behöver vara inloggad.' });

    // Bekräfta sessionens ägarskap (RLS-single).
    const { data: session, error: sErr } = await locals.supabase
      .from('chat_sessions')
      .select('id')
      .eq('id', params.id)
      .single();
    if (sErr || !session) return fail(404, { contextError: 'Konversationen hittades inte.' });

    const form = await request.formData();
    const submitted = form.getAll('ids').map(String).filter(Boolean);

    // Auktorisera id:na: behåll bara de som faktiskt är användarens egna
    // översättningar. RLS gör att .in() bara returnerar tillåtna rader.
    let validIds: string[] = [];
    if (submitted.length > 0) {
      const { data: owned } = await locals.supabase
        .from('translations')
        .select('id')
        .in('id', submitted);
      validIds = (owned ?? []).map((t) => t.id);
    }

    // Synka: rensa nuvarande kopplingar och sätt de nya.
    const { error: delErr } = await locals.supabase
      .from('chat_session_translations')
      .delete()
      .eq('session_id', params.id);
    if (delErr) return fail(500, { contextError: 'Kunde inte uppdatera valet. Försök igen.' });

    if (validIds.length > 0) {
      const rows = validIds.map((translation_id) => ({
        session_id: params.id,
        translation_id,
        user_id: user.id
      }));
      const { error: insErr } = await locals.supabase
        .from('chat_session_translations')
        .insert(rows);
      if (insErr) return fail(500, { contextError: 'Kunde inte spara valet. Försök igen.' });
    }

    return { contextSaved: true as const };
  }
};
