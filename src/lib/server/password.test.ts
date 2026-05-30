import { describe, it, expect } from 'vitest';
import { validatePasswordChange, MIN_PASSWORD_LENGTH } from './password';

describe('validatePasswordChange', () => {
  it('requires the current password', () => {
    const r = validatePasswordChange({
      currentPassword: '',
      newPassword: 'longenough1',
      confirmPassword: 'longenough1'
    });
    expect(r.ok).toBe(false);
  });

  it('rejects a too-short new password', () => {
    const r = validatePasswordChange({
      currentPassword: 'old',
      newPassword: 'short',
      confirmPassword: 'short'
    });
    expect(r.ok).toBe(false);
  });

  it('rejects an all-whitespace new password that meets the length', () => {
    const r = validatePasswordChange({
      currentPassword: 'old',
      newPassword: '        ',
      confirmPassword: '        '
    });
    expect(r.ok).toBe(false);
  });

  it('rejects when new and confirm differ', () => {
    const r = validatePasswordChange({
      currentPassword: 'old',
      newPassword: 'longenough1',
      confirmPassword: 'longenough2'
    });
    expect(r.ok).toBe(false);
  });

  it('accepts a valid change', () => {
    const r = validatePasswordChange({
      currentPassword: 'old',
      newPassword: 'x'.repeat(MIN_PASSWORD_LENGTH),
      confirmPassword: 'x'.repeat(MIN_PASSWORD_LENGTH)
    });
    expect(r.ok).toBe(true);
  });
});
