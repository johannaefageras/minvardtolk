// =============================================================================
// profile.ts – appspecifik profil (visningsnamn + pronomen), server-side
// =============================================================================
// E-post/lösenord bor i auth.users; här hanteras bara profiles-fälten. Samma
// nollrads-skydd som consent.ts: en update som inte träffar någon rad får inte
// passera tyst.
// =============================================================================

import type { SupabaseClient } from '@supabase/supabase-js';

export const ALLOWED_PRONOUNS = ['hon', 'han', 'hen', 'annat'] as const;
export type Pronoun = (typeof ALLOWED_PRONOUNS)[number];

const MAX_DISPLAY_NAME = 80;

export interface ProfileFields {
  displayName: string | null;
  pronoun: Pronoun | null;
}

export interface ProfileUpdate {
  display_name: string | null;
  pronoun: Pronoun | null;
}

/** Läser profilens visningsnamn och pronomen. RLS filtrerar på inloggad användare. */
export async function getProfile(supabase: SupabaseClient, userId: string): Promise<ProfileFields> {
  const { data, error } = await supabase
    .from('profiles')
    .select('display_name, pronoun')
    .eq('user_id', userId)
    .single();

  if (error || !data) {
    if (error) {
      console.error('[profile] getProfile DB-fel:', {
        code: (error as { code?: string }).code,
        message: error.message
      });
    }
    return { displayName: null, pronoun: null };
  }

  const pronoun = data.pronoun as string | null;
  return {
    displayName: (data.display_name as string | null) ?? null,
    pronoun: pronoun && (ALLOWED_PRONOUNS as readonly string[]).includes(pronoun)
      ? (pronoun as Pronoun)
      : null
  };
}

/** Validerar och normaliserar rå formulärinmatning. Tomt namn -> null. */
export function normalizeProfileInput(raw: {
  displayName: string;
  pronoun: string;
}): { ok: true; value: ProfileUpdate } | { ok: false; error: string } {
  const trimmed = raw.displayName.trim();
  if (trimmed.length > MAX_DISPLAY_NAME) {
    return { ok: false, error: `Namnet får vara högst ${MAX_DISPLAY_NAME} tecken.` };
  }

  const pronoun = raw.pronoun.trim();
  if (pronoun !== '' && !(ALLOWED_PRONOUNS as readonly string[]).includes(pronoun)) {
    return { ok: false, error: 'Ogiltigt pronomen.' };
  }

  return {
    ok: true,
    value: {
      display_name: trimmed === '' ? null : trimmed,
      pronoun: pronoun === '' ? null : (pronoun as Pronoun)
    }
  };
}

/**
 * Skriver profiluppdateringen. Returnerar ok:false vid DB-fel eller om ingen
 * rad träffades (tyst nollrads-uppdatering får inte tolkas som lyckad).
 */
export async function updateProfile(
  supabase: SupabaseClient,
  userId: string,
  value: ProfileUpdate
): Promise<{ ok: boolean }> {
  const { data, error } = await supabase
    .from('profiles')
    .update({ display_name: value.display_name, pronoun: value.pronoun })
    .eq('user_id', userId)
    .select('user_id');

  if (error) {
    console.error('[profile] updateProfile DB-fel:', {
      code: (error as { code?: string }).code,
      message: error.message
    });
    return { ok: false };
  }
  if (!data || data.length === 0) {
    return { ok: false };
  }
  return { ok: true };
}
