// =============================================================================
// arkiv/[id]/+page.server.ts – en sparad översättning i detalj
// =============================================================================
// RLS gör jobbet: .eq('id', params.id).single() returnerar bara en rad om den
// tillhör den inloggade användaren. Någon annans (eller en påhittad) id ger
// ingen rad → 404. Det är cross-account-skyddet i praktiken – ingen behöver
// jämföra user_id manuellt, och man kan inte gissa sig till andras poster.
// =============================================================================

import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals }) => {
  const { data, error: dbError } = await locals.supabase
    .from('translations')
    .select('id, title, translated_text, original_text, created_at')
    .eq('id', params.id)
    .single();

  if (dbError || !data) {
    throw error(404, 'Översättningen hittades inte.');
  }

  return { translation: data };
};

export const actions: Actions = {
  delete: async ({ params, locals }) => {
    const { user } = await locals.safeGetSession();
    if (!user) return fail(401, { deleteError: 'Du behöver vara inloggad.' });

    // RLS begränsar träffen till användarens egen rad.
    const { error: dbError } = await locals.supabase
      .from('translations')
      .delete()
      .eq('id', params.id);

    if (dbError) {
      return fail(500, { deleteError: 'Kunde inte radera översättningen. Försök igen.' });
    }

    throw redirect(303, '/arkiv');
  }
};
