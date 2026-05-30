// =============================================================================
// auth/+page.server.ts – server actions för logga in & registrera
// =============================================================================
// Två actions: ?/login och ?/register. Registreringen sätter samtycket atomiskt
// i samma flöde – man kan inte skapa konto utan att bocka i samtyckesrutan, och
// recordConsent körs direkt efter att kontot skapats.
//
// E-postbekräftelse är AV: signUp loggar in användaren direkt. (Kan slås på i
// Supabase senare utan kodändring – då måste flödet hantera ett bekräftelsesteg.)
// =============================================================================

import { fail, redirect } from '@sveltejs/kit';
import type { Actions } from './$types';
import { recordConsent } from '$lib/server/consent';

export const actions: Actions = {
  // ---- Logga in -----------------------------------------------------------
  login: async ({ request, locals }) => {
    const form = await request.formData();
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');

    if (!email || !password) {
      return fail(400, { mode: 'login', email, error: 'Fyll i e-post och lösenord.' });
    }

    const { error } = await locals.supabase.auth.signInWithPassword({ email, password });

    if (error) {
      // Medvetet vagt felmeddelande – avslöja inte om e-posten finns.
      return fail(400, { mode: 'login', email, error: 'Fel e-post eller lösenord.' });
    }

    throw redirect(303, '/oversatt');
  },

  // ---- Registrera ---------------------------------------------------------
  register: async ({ request, locals }) => {
    const form = await request.formData();
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');
    const consent = form.get('consent') === 'on';

    if (!email || !password) {
      return fail(400, { mode: 'register', email, error: 'Fyll i e-post och lösenord.' });
    }
    if (password.length < 8) {
      return fail(400, { mode: 'register', email, error: 'Lösenordet behöver vara minst 8 tecken.' });
    }
    // Samtycket är rättslig grund för att behandla hälsodata. Utan det – inget konto.
    if (!consent) {
      return fail(400, {
        mode: 'register',
        email,
        error: 'Du behöver godkänna hur Vårdtolken behandlar din text för att skapa ett konto.'
      });
    }

    const { data, error } = await locals.supabase.auth.signUp({ email, password });

    if (error || !data.user) {
      return fail(400, {
        mode: 'register',
        email,
        error: 'Kunde inte skapa kontot. E-posten kan redan vara registrerad.'
      });
    }

    // Profilraden skapas av databastriggern (handle_new_user). Här registrerar
    // vi själva samtycket: tidpunkt + policyversion.
    await recordConsent(locals.supabase, data.user.id);

    throw redirect(303, '/oversatt');
  }
};
