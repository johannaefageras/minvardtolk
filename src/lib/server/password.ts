// =============================================================================
// password.ts – validering för lösenordsbyte (server-side, ren funktion)
// =============================================================================
// Själva verifieringen av nuvarande lösenord och uppdateringen görs mot
// Supabase Auth i actionen. Här ligger bara den rena, testbara valideringen.
// =============================================================================

export const MIN_PASSWORD_LENGTH = 8;

export function validatePasswordChange(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): { ok: true } | { ok: false; error: string } {
  if (!input.currentPassword.trim()) {
    return { ok: false, error: 'Fyll i ditt nuvarande lösenord.' };
  }
  // Längdkrav + avvisa rena blanksteg (8 mellanslag uppfyller annars längden).
  if (input.newPassword.length < MIN_PASSWORD_LENGTH || input.newPassword.trim() === '') {
    return { ok: false, error: `Det nya lösenordet behöver vara minst ${MIN_PASSWORD_LENGTH} tecken.` };
  }
  if (input.newPassword !== input.confirmPassword) {
    return { ok: false, error: 'Lösenorden stämmer inte överens.' };
  }
  return { ok: true };
}
