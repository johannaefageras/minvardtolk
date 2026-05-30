// =============================================================================
// hooks.server.ts – Supabase per request + sessionvalidering
// =============================================================================
// Sätter upp en Supabase-serverklient för varje request (med användarens
// cookies) och lägger den på event.locals tillsammans med safeGetSession().
// Alla server-endpoints och load-funktioner använder dessa.
//
// safeGetSession() validerar JWT:n mot Supabase Auth-servern via getUser() –
// man litar ALDRIG bara på getSession(), eftersom den datan kommer från cookies
// och kan vara manipulerad. I en hälsoapp är den distinktionen inte teoretisk.
// =============================================================================

import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { type Handle, redirect } from '@sveltejs/kit';
import { sequence } from '@sveltejs/kit/hooks';
import { PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY } from '$env/static/public';

// Routes som kräver inloggning. Allt under dessa prefix skyddas.
const SKYDDADE_ROUTES = ['/oversatt', '/arkiv', '/chatt', '/konto'];

const supabase: Handle = async ({ event, resolve }) => {
  event.locals.supabase = createServerClient(
    PUBLIC_SUPABASE_URL,
    PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll: () => event.cookies.getAll(),
        setAll: (cookiesToSet: { name: string; value: string; options: CookieOptions }[]) => {
          cookiesToSet.forEach(({ name, value, options }) => {
            event.cookies.set(name, value, { ...options, path: '/' });
          });
        }
      }
    }
  );

  // Validerar sessionen ordentligt: getUser() kontrollerar JWT:n mot
  // Auth-servern. getSession() ensam litar på cookie-datan och räcker inte.
  event.locals.safeGetSession = async () => {
    const {
      data: { session }
    } = await event.locals.supabase.auth.getSession();
    if (!session) {
      return { session: null, user: null };
    }

    const {
      data: { user },
      error
    } = await event.locals.supabase.auth.getUser();
    if (error || !user) {
      // Ogiltig eller utgången – behandla som utloggad.
      return { session: null, user: null };
    }

    return { session, user };
  };

  return resolve(event, {
    filterSerializedResponseHeaders: (name) => name === 'content-range' || name === 'x-supabase-api-version'
  });
};

// Skyddar routerna: skickar utloggade till /auth, och loggar in-sidan vidare
// till appen om man redan är inloggad.
const guard: Handle = async ({ event, resolve }) => {
  const { user } = await event.locals.safeGetSession();
  const path = event.url.pathname;

  const ärSkyddad = SKYDDADE_ROUTES.some(
    (r) => path === r || path.startsWith(r + '/')
  );

  if (ärSkyddad && !user) {
    throw redirect(303, '/auth');
  }

  if (path === '/auth' && user) {
    throw redirect(303, '/oversatt');
  }

  return resolve(event);
};

export const handle = sequence(supabase, guard);
