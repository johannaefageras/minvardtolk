// =============================================================================
// auth/+page.server.ts – server actions för logga in & registrera
// =============================================================================
// Två actions: ?/login och ?/register.
//
// Samtycke är ett EGET steg (/auth/samtycke) – samma för alla, oavsett om man
// kommer in via e-post eller Google. Registreringsformuläret innehåller därför
// ingen samtyckeskryssruta längre. Efter inloggning/registrering lotsar
// consentRedirectTarget() den som saknar giltigt samtycke till samtyckessteget,
// annars in i appen. Den HÅRDA grinden ligger ändå i requireConsent() på varje
// endpoint som behandlar text – ett konto utan samtycke kan aldrig nå AI:n.
//
// E-postbekräftelse (Fix C): om signUp inte ger en session direkt (bekräftelse
// PÅ) studsar vi inte in i en skyddad rutt, utan visar ett "kolla din e-post"-
// tillstånd. När användaren sedan loggar in går de via samma samtyckesgrind.
// =============================================================================

import { fail, redirect } from '@sveltejs/kit';
import type { Actions } from './$types';
import { consentRedirectTarget } from '$lib/server/consent';

export const actions: Actions = {
  // ---- Logga in -----------------------------------------------------------
  login: async ({ request, locals }) => {
    const form = await request.formData();
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');

    if (!email || !password) {
      return fail(400, { mode: 'login', email, error: 'Fyll i e-post och lösenord.' });
    }

    const { data, error } = await locals.supabase.auth.signInWithPassword({ email, password });

    if (error || !data.user) {
      // Medvetet vagt felmeddelande – avslöja inte om e-posten finns.
      return fail(400, { mode: 'login', email, error: 'Fel e-post eller lösenord.' });
    }

    // Samtyckessteget om samtycke saknas/behöver förnyas, annars in i appen.
    throw redirect(303, await consentRedirectTarget(locals.supabase, data.user.id));
  },

  // ---- Registrera ---------------------------------------------------------
  register: async ({ request, locals }) => {
    const form = await request.formData();
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');

    if (!email || !password) {
      return fail(400, { mode: 'register', email, error: 'Fyll i e-post och lösenord.' });
    }
    if (password.length < 8) {
      return fail(400, { mode: 'register', email, error: 'Lösenordet behöver vara minst 8 tecken.' });
    }

    // Inget samtycke skickas vid signUp – det lämnas i nästa steg (/auth/samtycke).
    // handle_new_user-triggern skapar då en profilrad med tomt samtycke.
    const { data, error } = await locals.supabase.auth.signUp({ email, password });

    if (error || !data?.user) {
      return fail(400, {
        mode: 'register',
        email,
        error: 'Kunde inte skapa kontot. E-posten kan redan vara registrerad.'
      });
    }

    // Bekräftelse AV → session direkt → vidare till samtyckessteget (nytt konto
    // saknar alltid samtycke). Bekräftelse PÅ → ingen session → visa besked.
    if (data.session) {
      throw redirect(303, await consentRedirectTarget(locals.supabase, data.user.id));
    }

    return {
      mode: 'register' as const,
      email,
      awaitingConfirmation: true
    };
  }
};
