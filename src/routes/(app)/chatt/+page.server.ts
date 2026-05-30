// =============================================================================
// chatt/+page.server.ts – lista, skapa och radera konversationer
// =============================================================================
// Route-skyddet (inloggning) sker i hooks.server.ts. All åtkomst via den
// request-scopade klienten → RLS låser allt till användarens egna sessioner.
// Radering kaskaderar bort meddelanden och kontextkopplingar (on delete cascade).
// =============================================================================

import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
  const { data, error: dbError } = await locals.supabase
    .from('chat_sessions')
    .select('id, title, updated_at')
    .order('updated_at', { ascending: false });

  return { sessions: dbError ? [] : (data ?? []) };
};

export const actions: Actions = {
  create: async ({ locals }) => {
    const { user } = await locals.safeGetSession();
    if (!user) return fail(401, { error: 'Du behöver vara inloggad.' });

    const { data, error: dbError } = await locals.supabase
      .from('chat_sessions')
      .insert({ user_id: user.id })
      .select('id')
      .single();

    if (dbError || !data) {
      return fail(500, { error: 'Kunde inte skapa konversationen. Försök igen.' });
    }

    throw redirect(303, `/chatt/${data.id}`);
  },

  delete: async ({ request, locals }) => {
    const { user } = await locals.safeGetSession();
    if (!user) return fail(401, { deleteError: 'Du behöver vara inloggad.' });

    const form = await request.formData();
    const id = String(form.get('id') ?? '');
    if (!id) return fail(400, { deleteError: 'Saknar vilken konversation som ska raderas.' });

    // RLS gör att .eq('id', id) bara träffar en session som tillhör användaren.
    const { error: dbError } = await locals.supabase.from('chat_sessions').delete().eq('id', id);

    if (dbError) {
      return fail(500, { deleteError: 'Kunde inte radera konversationen. Försök igen.' });
    }

    return { deleted: true as const };
  }
};
