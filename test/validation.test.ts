import { test } from 'node:test';
import assert from 'node:assert/strict';
import { accountDeleteSchema, listingSchema, loginSchema, registerSchema, reportSchema, reportReviewSchema } from '../server/src/validation.js';

test('registration normalizes email and trims a display name', () => {
  const parsed = registerSchema.parse({ name: ' Alex Green ', email: 'ALEX@example.org ', password: 'long-enough-password' });
  assert.equal(parsed.name, 'Alex Green');
  assert.equal(parsed.email, 'alex@example.org');
});

test('registration rejects weak and oversized UTF-8 passwords', () => {
  assert.equal(registerSchema.safeParse({ name: 'Alex', email: 'alex@example.org', password: 'short' }).success, false);
  assert.equal(registerSchema.safeParse({ name: 'Alex', email: 'alex@example.org', password: '🌻'.repeat(19) }).success, false);
  assert.equal(loginSchema.safeParse({ email: 'alex@example.org', password: 'wrong' }).success, true);
});

test('listing validation rejects expired pickup deadlines and unknown categories', () => {
  const base = { title: 'Fresh apples', description: 'Picked today, please collect soon.', safetyAcknowledged: true, category: 'Produce', quantity: 4, unit: 'bags', pickupArea: 'Northside', pickupAddress: '10 Oak Street', availableUntil: new Date(Date.now() + 60_000).toISOString() };
  assert.equal(listingSchema.safeParse(base).success, true);
  assert.equal(listingSchema.safeParse({ ...base, safetyAcknowledged: false }).success, false);
  assert.equal(listingSchema.safeParse({ ...base, availableUntil: new Date(Date.now() - 60_000).toISOString() }).success, false);
  assert.equal(listingSchema.safeParse({ ...base, category: 'Mystery' }).success, false);
});

test('reports accept supported reasons and moderator actions only', () => {
  assert.equal(reportSchema.safeParse({ reason: 'food_safety' }).success, true);
  assert.equal(reportSchema.safeParse({ reason: 'other', details: 'x'.repeat(1001) }).success, false);
  assert.equal(reportReviewSchema.safeParse({ status: 'removed' }).success, true);
  assert.equal(reportReviewSchema.safeParse({ status: 'open' }).success, false);
  assert.equal(accountDeleteSchema.safeParse({ password: 'current password' }).success, true);
});
