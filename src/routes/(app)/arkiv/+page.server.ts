// =============================================================================
// arkiv/+page.server.ts – listar och raderar sparade översättningar
// =============================================================================
// Route-skyddet (inloggning) sker i hooks.server.ts. All åtkomst går via den
// request-scopade klienten, så RLS (auth.uid() = user_id) ser till att en
// användare bara kan lista och radera sina egna översättningar – inga manuella
// user_id-filter behövs, och en främmande rad kan inte nås ens om man försöker.
//
// Listan hämtar medvetet INTE originaltext eller hela översättningen – bara det
// som behövs för att visa raden. Hela texten läses först i detaljvyn.
// =============================================================================

import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
  const { data, error: dbError } = await locals.supabase
    .from('translations')
    .select('id, title, created_at')
    .order('created_at', { ascending: false });

  return { translations: dbError ? [] : (data ?? []) };
};

export const actions: Actions = {
  delete: async ({ request, locals }) => {
    const { user } = await locals.safeGetSession();
    if (!user) return fail(401, { deleteError: 'Du behöver vara inloggad.' });

    const form = await request.formData();
    const id = String(form.get('id') ?? '');
    if (!id) return fail(400, { deleteError: 'Saknar vilken översättning som ska raderas.' });

    // RLS gör att .eq('id', id) bara träffar en rad som tillhör användaren.
    const { error: dbError } = await locals.supabase.from('translations').delete().eq('id', id);

    if (dbError) {
      return fail(500, { deleteError: 'Kunde inte radera översättningen. Försök igen.' });
    }

    return { deleted: true as const };
  }
};
