// =============================================================================
// supabase.ts – Supabase-klient för webbläsaren
// =============================================================================
// Använder ENDAST publika nycklar (anon key). Den hemliga service-role-nyckeln
// får ALDRIG hamna här – den lever bara server-side. Anon-nyckeln är säker i
// klienten eftersom all dataåtkomst ändå begränsas av Row Level Security.
// =============================================================================

import { createBrowserClient } from '@supabase/ssr';
import { PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY } from '$env/static/public';

export const supabase = createBrowserClient(
  PUBLIC_SUPABASE_URL,
  PUBLIC_SUPABASE_ANON_KEY
);
