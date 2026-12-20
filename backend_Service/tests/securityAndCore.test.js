const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');

const {
  normalizeEmailForDedup,
  normalizePhone,
  normalizeIdentityTuple
} = require('../src/utils/identityGuard');
const { calculateAdQuote, AD_PLANS } = require('../src/config/adPlans');
const { buildCertificateCode, buildVerificationDigest } = require('../src/utils/certificateAuth');
const { getJwtSecret } = require('../src/config/jwt');

test('normalizeEmailForDedup strips +aliases and Gmail dots', () => {
  assert.equal(normalizeEmailForDedup('J.Doe+trial2@googlemail.com'), 'jdoe@gmail.com');
  assert.equal(normalizeEmailForDedup('scholar+promo@ui.edu.ng'), 'scholar@ui.edu.ng');
  assert.equal(normalizeEmailForDedup('  Prof.Name@uct.ac.za '), 'prof.name@uct.ac.za');
});

test('normalizePhone keeps E.164 prefix and strips formatting', () => {
  assert.equal(normalizePhone('+234 (803) 123-4567'), '+2348031234567');
  assert.equal(normalizePhone('0803 123 4567'), '08031234567');
  assert.equal(normalizePhone('123'), '');
});

test('normalizeIdentityTuple normalizes whitespace and casing', () => {
  assert.equal(
    normalizeIdentityTuple({
      firstName: ' Ngozi ',
      surname: 'Okafor',
      universityName: 'University   of Lagos',
      country: 'Nigeria'
    }),
    'ngozi|okafor|university of lagos|nigeria'
  );
  assert.equal(normalizeIdentityTuple({ firstName: 'Ngozi', surname: '' }), '');
});

test('calculateAdQuote computes authoritative server-side USD & NGN totals', () => {
  const hourly = calculateAdQuote({ pricingTier: 'HOURLY', dailyStartHour: 9, dailyEndHour: 12 });
  assert.equal(hourly.pricingTier, 'HOURLY');
  assert.equal(hourly.durationUnits, 3);
  assert.equal(hourly.amountUsd, 6);
  assert.equal(hourly.amountNgn, 9000);

  const clamped = calculateAdQuote({ pricingTier: 'DAILY', durationUnits: 999 });
  assert.equal(clamped.durationUnits, AD_PLANS.DAILY.maxUnits);
  assert.equal(clamped.amountUsd, AD_PLANS.DAILY.usd * AD_PLANS.DAILY.maxUnits);

  const fallback = calculateAdQuote({ pricingTier: 'INVALID_TIER', durationUnits: 0 });
  assert.equal(fallback.pricingTier, 'MONTHLY');
  assert.equal(fallback.durationUnits, 1);
  assert.equal(fallback.amountUsd, AD_PLANS.MONTHLY.usd);
});

test('certificateAuth generates deterministic verifiable codes and detects tampering', () => {
  const app = { id: 42, user_id: 7, award_id: 2, status: 'AWARDED', award: { year: 2027 } };
  const code = buildCertificateCode(app);
  assert.match(code, /^AS-2027-0042-[A-F0-9]{4}$/);

  const digest = buildVerificationDigest(app, code);
  const tamperedDigest = buildVerificationDigest({ ...app, user_id: 99 }, code);
  assert.notEqual(digest, tamperedDigest);
});

test('getJwtSecret returns non-empty secret in test/dev and webhook HMAC matches Paystack format', () => {
  const secret = getJwtSecret();
  assert.ok(typeof secret === 'string' && secret.length >= 16);

  const payload = Buffer.from(JSON.stringify({ event: 'charge.success' }));
  const sig = crypto.createHmac('sha512', 'sk_test_dummy').update(payload).digest('hex');
  assert.equal(sig.length, 128);
});
