export type AuthMethod = 'guest' | 'google' | 'email' | 'phone';

export interface AuthSession {
  uid: string;
  method: AuthMethod;
  displayName: string;
  identifier: string; // email, formatted phone, or 'Local Demo'
  photoURL?: string;
  signedInAt: string;
}

export interface CountryCodeOption {
  code: string;
  country: string;
  minDigits: number;
  maxDigits: number;
}

export const COUNTRY_CODES: CountryCodeOption[] = [
  { code: '+91', country: 'India', minDigits: 10, maxDigits: 10 },
  { code: '+1', country: 'US / Canada', minDigits: 10, maxDigits: 10 },
  { code: '+44', country: 'United Kingdom', minDigits: 10, maxDigits: 11 },
  { code: '+65', country: 'Singapore', minDigits: 8, maxDigits: 8 },
  { code: '+971', country: 'UAE', minDigits: 9, maxDigits: 9 },
  { code: '+61', country: 'Australia', minDigits: 9, maxDigits: 9 },
];

export const DEMO_EMAIL_USER = {
  name: 'Ananya Sharma',
  email: 'ananya.sharma@expirytracker.app',
  password: 'ExpiryGuard@2026',
};

export const DEMO_PHONE_OTP = '123456';
export const DEMO_EMAIL_MAGIC_CODE = '482910';

export function validateEmailAddress(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) return 'Please enter your email address.';
  const pattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!pattern.test(trimmed)) {
    return 'Enter a valid email address (for example, name@example.com).';
  }
  return null;
}

export function validateEmailPassword(password: string): string | null {
  if (!password) return 'Please enter your password.';
  if (password.length < 6) {
    return 'Password must be at least 6 characters.';
  }
  return null;
}

export function sanitizePhoneDigits(raw: string): string {
  return raw.replace(/\D/g, '');
}

export function validatePhoneNumber(countryCode: string, rawPhone: string): string | null {
  const digits = sanitizePhoneDigits(rawPhone);
  if (!digits) return 'Please enter your mobile phone number.';
  const country = COUNTRY_CODES.find((c) => c.code === countryCode);
  const min = country ? country.minDigits : 7;
  const max = country ? country.maxDigits : 15;
  if (digits.length < min || digits.length > max) {
    if (min === max) {
      return `Enter a valid ${min}-digit phone number for ${countryCode}.`;
    }
    return `Enter a valid ${min}–${max} digit phone number for ${countryCode}.`;
  }
  return null;
}

export function formatPhoneIdentifier(countryCode: string, rawPhone: string): string {
  const digits = sanitizePhoneDigits(rawPhone);
  if (digits.length === 10) {
    return `${countryCode} ${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  return `${countryCode} ${digits}`;
}

export function generateDemoOtp(): string {
  const min = 100000;
  const max = 999999;
  return String(Math.floor(min + Math.random() * (max - min + 1)));
}

export function validateOtpCode(code: string, expectedCode: string = DEMO_PHONE_OTP): string | null {
  const cleaned = code.replace(/\s+/g, '');
  if (!cleaned) return 'Enter the 6-digit verification code.';
  if (!/^\d{6}$/.test(cleaned)) return 'Verification code must be 6 digits.';
  if (cleaned !== expectedCode) {
    return `Invalid verification code. For instant demo access, use ${expectedCode}.`;
  }
  return null;
}

export function deriveDisplayNameFromEmail(email: string): string {
  const local = email.trim().split('@')[0] || 'User';
  const words = local
    .replace(/[._-]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3);
  if (words.length === 0) return 'EXPIRY TRACKER User';
  return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

export function getAuthMethodLabel(method: AuthMethod): string {
  switch (method) {
    case 'google':
      return 'Google';
    case 'email':
      return 'Email';
    case 'phone':
      return 'Phone OTP';
    default:
      return 'Local Demo';
  }
}
