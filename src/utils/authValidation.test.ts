import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEMO_EMAIL_MAGIC_CODE,
  DEMO_PHONE_OTP,
  deriveDisplayNameFromEmail,
  formatPhoneIdentifier,
  generateDemoOtp,
  getAuthMethodLabel,
  validateEmailAddress,
  validateEmailPassword,
  validateOtpCode,
  validatePhoneNumber,
} from './authValidation';

test('validates email addresses and derives clean display names', () => {
  assert.equal(validateEmailAddress('ananya.sharma@expirytracker.app'), null);
  assert.ok(validateEmailAddress(''));
  assert.ok(validateEmailAddress('invalid-email'));
  assert.equal(deriveDisplayNameFromEmail('ananya.sharma@expirytracker.app'), 'Ananya Sharma');
});

test('validates passwords with minimum length check', () => {
  assert.equal(validateEmailPassword('ExpiryGuard@2026'), null);
  assert.ok(validateEmailPassword(''));
  assert.ok(validateEmailPassword('12345'));
});

test('validates +91 10-digit phone numbers and formats identifier cleanly', () => {
  assert.equal(validatePhoneNumber('+91', '9876543210'), null);
  assert.equal(validatePhoneNumber('+91', '98765 43210'), null);
  assert.ok(validatePhoneNumber('+91', '12345'));
  assert.ok(validatePhoneNumber('+91', ''));
  assert.equal(formatPhoneIdentifier('+91', '9876543210'), '+91 98765 43210');
});

test('validates 6-digit OTP and Magic codes accurately', () => {
  assert.equal(validateOtpCode(DEMO_PHONE_OTP, DEMO_PHONE_OTP), null);
  assert.equal(validateOtpCode(DEMO_EMAIL_MAGIC_CODE, DEMO_EMAIL_MAGIC_CODE), null);
  assert.ok(validateOtpCode('123', DEMO_PHONE_OTP));
  assert.ok(validateOtpCode('999999', DEMO_PHONE_OTP));
  const dynamicOtp = generateDemoOtp();
  assert.match(dynamicOtp, /^\d{6}$/);
  assert.equal(validateOtpCode(dynamicOtp, dynamicOtp), null);
  assert.equal(getAuthMethodLabel('google'), 'Google');
  assert.equal(getAuthMethodLabel('email'), 'Email');
  assert.equal(getAuthMethodLabel('phone'), 'Phone OTP');
  assert.equal(getAuthMethodLabel('guest'), 'Local Demo');
});
