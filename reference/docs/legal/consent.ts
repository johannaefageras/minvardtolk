// =============================================================================
// consent.ts – samtyckesgrind (server-side)
// =============================================================================
// Schemat lagrar samtycke, men databasen kan inte tvinga fram att appen
// faktiskt kontrollerar det. Den kontrollen MÅSTE ske i applikationen, och den
// MÅSTE ske server-side – en klientkontroll kan kringgås.
//
// Regeln: ingen behandling av text (översättning eller chatt) får ske utan att
// användaren har ett giltigt, icke-återkallat samtycke. Anropa requireConsent()
// allra först i varje endpoint som behandlar text, innan något skickas till AI.
// =============================================================================

import type { SupabaseClient } from '@supabase/supabase-js';
import { error } from '@sveltejs/kit';

// Höj denna när integritetspolicyn ändras väsentligt. Användare vars sparade
// version är äldre bör behöva lämna förnyat samtycke (se needsRenewedConsent).
export const CURRENT_POLICY_VERSION = '1.0';

export interface ConsentStatus {
  hasConsent: boolean;
  needsRenewal: boolean;
  givenAt: string | null;
  policyVersion: string | null;
}

/**
 * Läser användarens samtyckesstatus ur profiles. Filtrerar implicit på
 * inloggad användare via RLS (klienten skapas per request med användarens
 * session).
 */
export async function getConsentStatus(
  supabase: SupabaseClient,
  userId: string
): Promise<ConsentStatus> {
  const { data, error: dbError } = await supabase
    .from('profiles')
    .select('consent_given_at, consent_withdrawn_at, consent_policy_version')
    .eq('user_id', userId)
    .single();

  if (dbError || !data) {
    return { hasConsent: false, needsRenewal: false, givenAt: null, policyVersion: null };
  }

  const given = data.consent_given_at as string | null;
  const withdrawn = data.consent_withdrawn_at as string | null;
  const version = data.consent_policy_version as string | null;

  // Giltigt samtycke = givet, inte återkallat.
  const hasConsent = Boolean(given) && !withdrawn;

  // Behöver förnyas om man samtyckt till en äldre policyversion.
  const needsRenewal = hasConsent && version !== CURRENT_POLICY_VERSION;

  return { hasConsent, needsRenewal, givenAt: given, policyVersion: version };
}

/**
 * Grind att lägga FÖRST i varje endpoint som behandlar text. Kastar 403 om
 * giltigt samtycke saknas, så att ingen text når AI-tjänsten utan grund.
 *
 * Exempel i en +server.ts:
 *
 *   const { user } = await locals.safeGetSession();
 *   if (!user) throw error(401, 'Inte inloggad');
 *   await requireConsent(locals.supabase, user.id);
 *   // ... först här får texten skickas vidare
 */
export async function requireConsent(supabase: SupabaseClient, userId: string): Promise<void> {
  const status = await getConsentStatus(supabase, userId);

  if (!status.hasConsent) {
    throw error(403, {
      message:
        'Du behöver godkänna hur Vårdtolken behandlar din text innan du kan använda tjänsten.'
    });
  }

  if (status.needsRenewal) {
    throw error(403, {
      message:
        'Integritetspolicyn har uppdaterats. Du behöver godkänna den nya versionen innan du fortsätter.'
    });
  }
}

/**
 * Registrerar samtycke. Anropas när användaren bockar i rutan. Sätter tidpunkt
 * och vilken policyversion det gällde, och nollställer ev. tidigare återkallelse.
 */
export async function recordConsent(supabase: SupabaseClient, userId: string): Promise<void> {
  const { error: dbError } = await supabase
    .from('profiles')
    .update({
      consent_given_at: new Date().toISOString(),
      consent_policy_version: CURRENT_POLICY_VERSION,
      consent_withdrawn_at: null
    })
    .eq('user_id', userId);

  if (dbError) {
    throw error(500, 'Kunde inte spara samtycket. Försök igen.');
  }
}

/**
 * Återkallar samtycke. Efter detta vägrar requireConsent ny behandling.
 * Raderar INTE redan sparad data – det är ett separat, uttryckligt val som
 * användaren gör i kontoinställningarna.
 */
export async function withdrawConsent(supabase: SupabaseClient, userId: string): Promise<void> {
  const { error: dbError } = await supabase
    .from('profiles')
    .update({ consent_withdrawn_at: new Date().toISOString() })
    .eq('user_id', userId);

  if (dbError) {
    throw error(500, 'Kunde inte återkalla samtycket. Försök igen.');
  }
}
