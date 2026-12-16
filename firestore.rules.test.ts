import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const rulesSource = fs.readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');
const blueprint = JSON.parse(fs.readFileSync(new URL('./firebase-blueprint.json', import.meta.url), 'utf8'));

test('firestore.rules defines default-deny catch-all and enforces email_verified + owner gate', () => {
  assert.match(rulesSource, /rules_version = '2';/);
  assert.match(rulesSource, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
  assert.match(rulesSource, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesSource, /request\.auth\.uid == userId/);
  assert.match(rulesSource, /exists\(\/databases\/\$\(database\)\/documents\/users\/\$\(userId\)\)/);
});

test('every collection in firebase-blueprint.json has an explicit match block and validation helper', () => {
  const paths = Object.keys(blueprint.firestore);
  assert.ok(paths.includes('/users/{userId}'));
  assert.ok(paths.includes('/users/{userId}/products/{productId}'));
  assert.ok(paths.includes('/users/{userId}/notifications/{notificationId}'));
  assert.ok(paths.includes('/users/{userId}/consumptionHistory/{recordId}'));

  assert.match(rulesSource, /match \/users\/\{userId\}/);
  assert.match(rulesSource, /match \/products\/\{productId\}/);
  assert.match(rulesSource, /match \/notifications\/\{notificationId\}/);
  assert.match(rulesSource, /match \/consumptionHistory\/\{recordId\}/);

  assert.match(rulesSource, /isValidUserProfile/);
  assert.match(rulesSource, /isValidProduct/);
  assert.match(rulesSource, /isValidNotification/);
  assert.match(rulesSource, /isValidConsumptionRecord/);
});

test('terminal states, immutable keys, and server timestamps are strictly enforced', () => {
  assert.match(rulesSource, /existing\(\)\.status != 'Consumed'/);
  assert.match(rulesSource, /existing\(\)\.status != 'Responded'/);
  assert.match(rulesSource, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesSource, /incoming\(\)\.updatedAt == request\.time/);
  assert.match(rulesSource, /allow update: if false;/);
});
