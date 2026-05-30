// =============================================================================
// +layout.server.ts – delar session/user till alla sidor
// =============================================================================
// Kör på servern för varje sidladdning och skickar med inloggningsstatus till
// klienten. Sjäva route-skyddet sker i hooks.server.ts (guard); här handlar det
// om att UI:t ska veta om man är inloggad eller inte.
// =============================================================================

import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
  const { session, user } = await locals.safeGetSession();
  return { session, user };
};
