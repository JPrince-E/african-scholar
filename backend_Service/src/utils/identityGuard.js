const crypto = require('crypto');
const { sequelize } = require('../models');

let trialTableReady = false;

async function ensureTrialRedemptionsTable() {
  if (trialTableReady) return;
  try {
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS trial_redemptions (
        id SERIAL PRIMARY KEY,
        identity_hash VARCHAR(64) UNIQUE NOT NULL,
        identity_type VARCHAR(32) NOT NULL,
        first_user_id INTEGER,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    trialTableReady = true;
  } catch (err) {
    console.warn('Trial redemptions table setup notice:', err.message);
  }
}

/**
 * Normalize an email for duplicate-account detection:
 * - lowercase & trim
 * - strip +subaddressing (user+tag@domain -> user@domain)
 * - for Gmail/Googlemail, strip dots in local-part and unify domain to gmail.com
 */
function normalizeEmailForDedup(email) {
  if (typeof email !== 'string') return '';
  const clean = email.trim().toLowerCase();
  const atIdx = clean.indexOf('@');
  if (atIdx <= 0) return clean;

  let local = clean.slice(0, atIdx);
  let domain = clean.slice(atIdx + 1);

  const plusIdx = local.indexOf('+');
  if (plusIdx > 0) {
    local = local.slice(0, plusIdx);
  }

  if (domain === 'googlemail.com') {
    domain = 'gmail.com';
  }
  if (domain === 'gmail.com') {
    local = local.replace(/\./g, '');
  }

  return `${local}@${domain}`;
}

function normalizePhone(phone) {
  if (typeof phone !== 'string') return '';
  const trimmed = phone.trim();
  if (!trimmed) return '';
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 7) return '';
  return hasPlus ? `+${digits}` : digits;
}

function normalizeIdentityTuple({ firstName, surname, universityName, country }) {
  const parts = [firstName, surname, universityName, country].map((v) =>
    String(v || '').trim().toLowerCase().replace(/\s+/g, ' ')
  );
  if (parts.some((p) => !p)) return '';
  return parts.join('|');
}

function hashIdentityToken(value) {
  if (!value) return '';
  return crypto.createHash('sha256').update(`pas-identity-v1:${value}`).digest('hex');
}

function buildIdentityTokens({ email, phone, firstName, surname, universityName, country }) {
  const tokens = [];
  const normEmail = normalizeEmailForDedup(email);
  if (normEmail) {
    tokens.push({ type: 'EMAIL', hash: hashIdentityToken(`email:${normEmail}`) });
  }
  const normPhone = normalizePhone(phone);
  if (normPhone) {
    tokens.push({ type: 'PHONE', hash: hashIdentityToken(`phone:${normPhone}`) });
  }
  const normTuple = normalizeIdentityTuple({ firstName, surname, universityName, country });
  if (normTuple) {
    tokens.push({ type: 'SCHOLAR_TUPLE', hash: hashIdentityToken(`scholar:${normTuple}`) });
  }
  return tokens;
}

async function hasRedeemedTrial(identityPayload) {
  await ensureTrialRedemptionsTable();
  const tokens = buildIdentityTokens(identityPayload);
  if (tokens.length === 0) return false;
  try {
    const hashes = tokens.map((t) => t.hash);
    const rows = await sequelize.query(
      'SELECT 1 FROM trial_redemptions WHERE identity_hash IN (:hashes) LIMIT 1',
      { replacements: { hashes }, type: sequelize.QueryTypes.SELECT }
    );
    return rows.length > 0;
  } catch (err) {
    console.warn('Trial redemption lookup warning:', err.message);
    return false;
  }
}

async function recordTrialRedemption(identityPayload, userId) {
  await ensureTrialRedemptionsTable();
  const tokens = buildIdentityTokens(identityPayload);
  for (const token of tokens) {
    await sequelize.query(
      `INSERT INTO trial_redemptions (identity_hash, identity_type, first_user_id)
       VALUES (:hash, :type, :userId)
       ON CONFLICT (identity_hash) DO NOTHING`,
      {
        replacements: { hash: token.hash, type: token.type, userId },
        type: sequelize.QueryTypes.INSERT
      }
    ).catch(() => {});
  }
}

module.exports = {
  normalizeEmailForDedup,
  normalizePhone,
  normalizeIdentityTuple,
  hasRedeemedTrial,
  recordTrialRedemption
};
