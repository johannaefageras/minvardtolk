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

  // Profil saknas eller läsfel (t.ex. race vid kontoskapande): håll grinden
  // stängd och behandla som "inget samtycke". Fail-safe åt rätt håll.
  // OBS: ett RIKTIGT DB-fel (t.ex. saknad tabell) maskeras annars som "inget
  // samtycke". Logga därför felet – metadata om felet, ingen hälsotext.
  if (dbError) {
    console.error('[consent] getConsentStatus DB-fel:', {
      code: dbError.code,
      message: dbError.message,
      details: dbError.details,
      hint: dbError.hint
    });
  }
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
 * Vart en nyss inloggad användare ska skickas. Samtycke är ett EGET steg oavsett
 * inloggningssätt (e-post eller Google): saknas giltigt samtycke – eller behöver
 * det förnyas – går vägen till /auth/samtycke, annars in i appen. Används av
 * inloggning, registrering och OAuth-callbacken så att flödet är ett och samma.
 */
export async function consentRedirectTarget(
  supabase: SupabaseClient,
  userId: string
): Promise<string> {
  const status = await getConsentStatus(supabase, userId);
  return status.hasConsent && !status.needsRenewal ? '/oversatt' : '/auth/samtycke';
}

/**
 * Registrerar samtycke. Används för förnyat samtycke (t.ex. ny policyversion)
 * och om ett tidigare återkallat samtycke ges på nytt. Själva registreringen
 * vid kontoskapande sker atomiskt i databastriggern (se schema.sql).
 *
 * Skyddar mot "tyst lyckad" uppdatering: en update som inte matchar någon rad
 * ger inget DB-fel men skriver heller inget. Vi begär därför tillbaka de
 * påverkade raderna och kräver att exakt en rad ändrades.
 */
export async function recordConsent(supabase: SupabaseClient, userId: string): Promise<void> {
  const { data, error: dbError } = await supabase
    .from('profiles')
    .update({
      consent_given_at: new Date().toISOString(),
      consent_policy_version: CURRENT_POLICY_VERSION,
      consent_withdrawn_at: null
    })
    .eq('user_id', userId)
    .select('user_id');

  if (dbError) {
    console.error('[consent] recordConsent DB-fel:', {
      code: dbError.code,
      message: dbError.message,
      details: dbError.details,
      hint: dbError.hint
    });
    throw error(500, 'Kunde inte spara samtycket. Försök igen.');
  }
  if (!data || data.length === 0) {
    // Ingen rad matchade – profilen saknas eller id stämmer inte. Får INTE
    // passera tyst, då skulle requireConsent senare blockera utan tydlig orsak.
    throw error(500, 'Kunde inte spara samtycket: ingen profil hittades.');
  }
}

/**
 * Återkallar samtycke. Efter detta vägrar requireConsent ny behandling.
 * Raderar INTE redan sparad data – det är ett separat, uttryckligt val som
 * användaren gör i kontoinställningarna. Samma nollradsskydd som recordConsent.
 */
export async function withdrawConsent(supabase: SupabaseClient, userId: string): Promise<void> {
  const { data, error: dbError } = await supabase
    .from('profiles')
    .update({ consent_withdrawn_at: new Date().toISOString() })
    .eq('user_id', userId)
    .select('user_id');

  if (dbError) {
    throw error(500, 'Kunde inte återkalla samtycket. Försök igen.');
  }
  if (!data || data.length === 0) {
    throw error(500, 'Kunde inte återkalla samtycket: ingen profil hittades.');
  }
}
