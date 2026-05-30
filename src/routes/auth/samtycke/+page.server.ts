// =============================================================================
// auth/samtycke/+page.server.ts – samtyckessteg (t.ex. efter Google-inloggning)
// =============================================================================
// Den som loggat in utan att ha lämnat samtycke (typiskt via Google) hamnar här.
// Sidan visar SAMMA samtyckesinformation som registreringen och kräver ett
// uttryckligt, inledningsvis ibockat-fritt godkännande innan något kan behandlas.
// recordConsent skriver samtycket (med nollradsskydd).
//
// Har användaren redan giltigt samtycke finns inget att göra här → in i appen.
// =============================================================================

import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getConsentStatus, recordConsent } from '$lib/server/consent';

export const load: PageServerLoad = async ({ locals }) => {
  const { user } = await locals.safeGetSession();
  if (!user) throw redirect(303, '/auth');

  const consent = await getConsentStatus(locals.supabase, user.id);
  if (consent.hasConsent && !consent.needsRenewal) {
    throw redirect(303, '/oversatt');
  }

  return { email: user.email ?? '', renewal: consent.needsRenewal };
};

export const actions: Actions = {
  default: async ({ request, locals }) => {
    const { user } = await locals.safeGetSession();
    if (!user) return fail(401, { error: 'Du behöver vara inloggad.' });

    const form = await request.formData();
    const consent = form.get('consent') === 'on';
    if (!consent) {
      return fail(400, {
        error: 'Du behöver godkänna hur Vårdtolken behandlar din text för att fortsätta.'
      });
    }

    // Skriver samtycket atomiskt nog för vårt syfte: recordConsent kräver att
    // exakt en profilrad uppdaterades (annars kastas fel) – inget tyst miss.
    await recordConsent(locals.supabase, user.id);

    throw redirect(303, '/oversatt');
  }
};
