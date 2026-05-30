// =============================================================================
// oversatt/+page.server.ts – samtyckesstatus + spara översättning i arkivet
// =============================================================================
// Route-skyddet (inloggning krävs) sker i hooks.server.ts. Här:
//   load        – läser samtyckesstatus så UI:t kan visa ett lugnt "samtycke
//                 behövs"-läge i stället för att låta användaren skriva en text
//                 och först då mötas av ett fel. Den HÅRDA grinden sitter ändå i
//                 translate-endpointen.
//   save (action) – sparar en översättning i arkivet (tabellen translations).
//
// Dataminimering: originaltexten sparas BARA om användaren aktivt bockat i det
// för just den här posten. Annars lagras enbart översättningen.
// =============================================================================

import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getConsentStatus, requireConsent } from '$lib/server/consent';

export const load: PageServerLoad = async ({ locals }) => {
  const { user } = await locals.safeGetSession();

  const consent = user
    ? await getConsentStatus(locals.supabase, user.id)
    : { hasConsent: false, needsRenewal: false, givenAt: null, policyVersion: null };

  return {
    canTranslate: consent.hasConsent && !consent.needsRenewal,
    needsRenewal: consent.needsRenewal
  };
};

// Titel sätts automatiskt: dagens datum + en kort början av översättningen, så
// att arkivlistan kan visa något igenkännbart utan att läsa hela texten.
function makeTitle(translated: string): string {
  const date = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
  const snippet = translated.replace(/\s+/g, ' ').trim().slice(0, 60);
  return snippet ? `${date} · ${snippet}` : date;
}

export const actions: Actions = {
  save: async ({ request, locals }) => {
    const { user } = await locals.safeGetSession();
    if (!user) return fail(401, { saveError: 'Du behöver vara inloggad.' });

    // Samtycke är rättslig grund även för att LAGRA hälsotext, inte bara skicka
    // den till AI. Grinda därför sparandet på samma sätt.
    await requireConsent(locals.supabase, user.id);

    const form = await request.formData();
    const translated = String(form.get('translated') ?? '').trim();
    const original = String(form.get('original') ?? '').trim();
    const saveOriginal = form.get('saveOriginal') === 'on';

    if (!translated) {
      return fail(400, { saveError: 'Det finns ingen översättning att spara.' });
    }

    const { error: dbError } = await locals.supabase.from('translations').insert({
      user_id: user.id,
      title: makeTitle(translated),
      translated_text: translated,
      // Dataminimering: null om användaren inte uttryckligen valt att spara originalet.
      original_text: saveOriginal && original ? original : null
    });

    if (dbError) {
      return fail(500, { saveError: 'Kunde inte spara översättningen. Försök igen.' });
    }

    return { saved: true as const };
  }
};
