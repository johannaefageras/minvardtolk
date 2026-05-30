// =============================================================================
// konto/+page.server.ts – kontoinställningar: samtycke, utloggning, radering
// =============================================================================
// Route-skyddet (inloggning) sker i hooks.server.ts. Här ligger fyra actions:
//
//   renewConsent    – förnya samtycke (ny policyversion eller efter återkallande)
//   withdrawConsent – återkalla samtycke (raderar INTE data – det är separat)
//   signOut         – logga ut
//   deleteAccount   – radera kontot och ALL data, oåterkalleligt
//
// Radering är medvetet en egen, tydligt bekräftad handling: användaren måste
// skriva sin e-postadress för att bekräfta. Den använder service-role-klienten
// (auth.admin.deleteUser), vilket kaskaderar bort profil, översättningar och
// chattar via FK:erna mot auth.users.
// =============================================================================

import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import {
  getConsentStatus,
  recordConsent,
  withdrawConsent,
  CURRENT_POLICY_VERSION
} from '$lib/server/consent';
import { createAdminClient } from '$lib/server/admin';
import { getProfile, normalizeProfileInput, updateProfile } from '$lib/server/profile';
import { validatePasswordChange } from '$lib/server/password';

export const load: PageServerLoad = async ({ locals }) => {
  const { user } = await locals.safeGetSession();
  // Guarden i hooks skickar redan utloggade till /auth; detta är defensivt.
  if (!user) throw redirect(303, '/auth');

  const [consent, profile] = await Promise.all([
    getConsentStatus(locals.supabase, user.id),
    getProfile(locals.supabase, user.id)
  ]);

  return {
    email: user.email ?? '',
    displayName: profile.displayName,
    pronoun: profile.pronoun,
    consent,
    currentPolicyVersion: CURRENT_POLICY_VERSION
  };
};

export const actions: Actions = {
  // ---- Förnya samtycke ----------------------------------------------------
  renewConsent: async ({ locals }) => {
    const { user } = await locals.safeGetSession();
    if (!user) return fail(401, { error: 'Du behöver vara inloggad.' });

    await recordConsent(locals.supabase, user.id);
    return { ok: 'consentRenewed' as const };
  },

  // ---- Återkalla samtycke -------------------------------------------------
  withdrawConsent: async ({ locals }) => {
    const { user } = await locals.safeGetSession();
    if (!user) return fail(401, { error: 'Du behöver vara inloggad.' });

    await withdrawConsent(locals.supabase, user.id);
    return { ok: 'consentWithdrawn' as const };
  },

  // ---- Uppdatera profil (visningsnamn + pronomen) ------------------------
  updateProfile: async ({ request, locals }) => {
    const { user } = await locals.safeGetSession();
    if (!user) return fail(401, { profileError: 'Du behöver vara inloggad.' });

    const form = await request.formData();
    const normalized = normalizeProfileInput({
      displayName: String(form.get('display_name') ?? ''),
      pronoun: String(form.get('pronoun') ?? '')
    });
    if (!normalized.ok) {
      return fail(400, { profileError: normalized.error });
    }

    const result = await updateProfile(locals.supabase, user.id, normalized.value);
    if (!result.ok) {
      return fail(500, { profileError: 'Kunde inte spara profilen. Försök igen.' });
    }

    return { ok: 'profileSaved' as const };
  },

  // ---- Byt lösenord -------------------------------------------------------
  // Verifierar nuvarande lösenord (signInWithPassword) innan updateUser, så att
  // en övertagen/öppen session inte kan byta lösenord utan att kunna det gamla.
  changePassword: async ({ request, locals }) => {
    const { user } = await locals.safeGetSession();
    if (!user?.email) return fail(401, { passwordError: 'Du behöver vara inloggad.' });

    const form = await request.formData();
    const currentPassword = String(form.get('current_password') ?? '');
    const newPassword = String(form.get('new_password') ?? '');
    const confirmPassword = String(form.get('confirm_password') ?? '');

    const valid = validatePasswordChange({ currentPassword, newPassword, confirmPassword });
    if (!valid.ok) {
      return fail(400, { passwordError: valid.error });
    }

    // Verifiera nuvarande lösenord. Vagt fel om det inte stämmer.
    const { error: signInError } = await locals.supabase.auth.signInWithPassword({
      email: user.email,
      password: currentPassword
    });
    if (signInError) {
      return fail(400, { passwordError: 'Nuvarande lösenord stämmer inte.' });
    }

    const { error: updateError } = await locals.supabase.auth.updateUser({ password: newPassword });
    if (updateError) {
      return fail(500, { passwordError: 'Kunde inte byta lösenord. Försök igen om en stund.' });
    }

    return { ok: 'passwordChanged' as const };
  },

  // ---- Logga ut -----------------------------------------------------------
  signOut: async ({ locals }) => {
    await locals.supabase.auth.signOut();
    throw redirect(303, '/auth');
  },

  // ---- Radera konto -------------------------------------------------------
  deleteAccount: async ({ request, locals }) => {
    const { user } = await locals.safeGetSession();
    if (!user) return fail(401, { error: 'Du behöver vara inloggad.' });

    const form = await request.formData();
    const confirm = String(form.get('confirm') ?? '').trim();

    // Bekräftelse: e-posten måste matcha (skiftlägesokänsligt). Skyddar mot
    // oavsiktlig radering – en ren ja/nej-knapp räcker inte för något så slutligt.
    if (!user.email || confirm.toLowerCase() !== user.email.toLowerCase()) {
      return fail(400, {
        deleteError: 'Skriv din e-postadress exakt för att bekräfta raderingen.'
      });
    }

    // Service-role krävs: en användare kan inte radera sin egen auth-rad med sin
    // vanliga klient. Raderingen kaskaderar bort all appdata via FK:erna.
    const admin = createAdminClient();
    const { error: delError } = await admin.auth.admin.deleteUser(user.id);

    if (delError) {
      return fail(500, {
        deleteError: 'Kontot kunde inte raderas just nu. Försök igen om en stund.'
      });
    }

    // Rensa sessionscookies (kontot finns inte längre). Best effort.
    await locals.supabase.auth.signOut().catch(() => {});

    throw redirect(303, '/auth');
  }
};
