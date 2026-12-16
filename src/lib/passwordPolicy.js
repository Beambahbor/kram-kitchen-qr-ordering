export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export function getPasswordChecks(password) {
  const raw = typeof password === 'string' ? password : '';
  return {
    minLength: raw.length >= PASSWORD_MIN_LENGTH && raw.length <= PASSWORD_MAX_LENGTH,
    hasUpper: /[A-Z]/.test(raw),
    hasLower: /[a-z]/.test(raw),
    hasNumber: /[0-9]/.test(raw),
    noSpaces: raw.length > 0 && !/\s/.test(raw),
  };
}

export function validatePasswordStrength(password) {
  const raw = typeof password === 'string' ? password : '';
  if (raw.length < PASSWORD_MIN_LENGTH || raw.length > PASSWORD_MAX_LENGTH) {
    return {
      valid: false,
      error: `รหัสผ่านต้องมีความยาว ${PASSWORD_MIN_LENGTH}–${PASSWORD_MAX_LENGTH} ตัวอักษร`,
    };
  }
  if (/\s/.test(raw)) {
    return { valid: false, error: 'รหัสผ่านต้องไม่มีช่องว่าง' };
  }
  if (!/[A-Z]/.test(raw) || !/[a-z]/.test(raw) || !/[0-9]/.test(raw)) {
    return {
      valid: false,
      error: 'รหัสผ่านต้องประกอบด้วยตัวพิมพ์ใหญ่ (A-Z), ตัวพิมพ์เล็ก (a-z) และตัวเลข (0-9)',
    };
  }
  return { valid: true, error: '' };
}
