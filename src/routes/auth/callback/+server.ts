// =============================================================================
// auth/callback/+server.ts – OAuth-callback (Google)
// =============================================================================
// Google skickar tillbaka webbläsaren hit med ?code=... efter inloggning. Vi
// växlar koden mot en session (PKCE-verifieraren ligger i en cookie som
// webbläsarklienten satte vid signInWithOAuth, och som server-klienten i
// hooks.server.ts kan läsa).
//
// Samtyckesgrind: en Google-användare har aldrig kryssat i samtyckesrutan, så
// förstagångsanvändare saknar samtycke. Vi lotsar därför den som saknar giltigt
// samtycke vidare till /auth/samtycke i stället för rakt in i appen, där de
// annars skulle mötas av en vägg vid första översättningen.
// =============================================================================

import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { consentRedirectTarget } from '$lib/server/consent';

export const GET: RequestHandler = async ({ url, locals }) => {
  const code = url.searchParams.get('code');

  // Avbrutet eller nekat hos Google (eller manipulerad länk): tillbaka till /auth.
  if (!code) {
    throw redirect(303, '/auth');
  }

  const { error } = await locals.supabase.auth.exchangeCodeForSession(code);
  if (error) {
    throw redirect(303, '/auth');
  }

  // Sessionen finns nu. Avgör vart användaren ska beroende på samtycke.
  const { user } = await locals.safeGetSession();
  if (!user) {
    throw redirect(303, '/auth');
  }

  // Samma samtyckesgrind som e-postflödet: saknas samtycke → samtyckessteget.
  throw redirect(303, await consentRedirectTarget(locals.supabase, user.id));
};
