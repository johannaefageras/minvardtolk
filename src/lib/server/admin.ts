// =============================================================================
// admin.ts – Supabase service-role-klient (server-only, snäv adminanvändning)
// =============================================================================
// Service-role-nyckeln kringgår Row Level Security helt. Den är därför ENBART
// till för smala, väl avgränsade administrativa operationer som inte kan göras
// med användarens egen request-scopade klient – i praktiken: radera ett konto
// (auth.admin.deleteUser), vilket kaskaderar bort all appdata via FK:erna.
//
// Den här filen ligger under $lib/server och kan därför aldrig importeras in i
// klientbundeln (SvelteKit blockerar det). Nyckeln läses från $env/static/private
// och får aldrig hamna i en PUBLIC_-variabel eller i webbläsaren.
//
// Använd alltid användarens vanliga locals.supabase för vanlig dataåtkomst –
// den här klienten ska vara undantaget, inte regeln.
// =============================================================================

import { createClient } from '@supabase/supabase-js';
import { PUBLIC_SUPABASE_URL } from '$env/static/public';
import { SUPABASE_SERVICE_ROLE_KEY } from '$env/static/private';

export function createAdminClient() {
  return createClient(PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });
}
