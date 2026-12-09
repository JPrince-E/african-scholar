const crypto = require('crypto');

const getSecret = () =>
  process.env.CERTIFICATE_SECRET ||
  process.env.JWT_SECRET ||
  'pan-african-scholars-credential-ledger-2027';

function computeCredentialHmac(app) {
  const payload = `${app.id}:${app.user_id}:${app.award_id}`;
  return crypto.createHmac('sha256', getSecret()).update(payload).digest('hex').toUpperCase();
}

function getCertificateYear(app) {
  const awardYear = app?.award?.year;
  if (awardYear) return Number(awardYear);
  const ts = app?.updatedAt || app?.updated_at || app?.submitted_at;
  const parsed = ts ? new Date(ts) : null;
  return parsed && !Number.isNaN(parsed.getTime()) ? parsed.getFullYear() : 2027;
}

function buildCertificateCode(app) {
  if (!app?.id) return null;
  const year = getCertificateYear(app);
  const padded = String(app.id).padStart(4, '0');
  const tag = computeCredentialHmac(app).slice(0, 4);
  return `AS-${year}-${padded}-${tag}`;
}

function buildVerificationDigest(app, certificateCode) {
  const payload = `${certificateCode}:${app.user_id}:${app.award_id}:${app.status}`;
  return `0x${crypto.createHmac('sha256', getSecret()).update(payload).digest('hex').slice(0, 32)}`;
}

function parseCredentialCode(rawCode) {
  if (!rawCode || typeof rawCode !== 'string') return null;
  const clean = rawCode.trim().toUpperCase();
  // Matches AS-2027-0001, PAS-2027-0001, AS-2027-0001-A7F3, PAS-2027-0001-A7F3
  const fullMatch = clean.match(/^(?:P?AS)-(\d{4})-(\d+)(?:-([A-F0-9]{4,8}))?$/i);
  if (fullMatch) {
    return {
      raw: clean,
      year: parseInt(fullMatch[1], 10),
      applicationId: parseInt(fullMatch[2], 10),
      checksum: fullMatch[3] ? fullMatch[3].toUpperCase() : null
    };
  }
  const numericOnly = clean.match(/^(\d+)$/);
  if (numericOnly) {
    return {
      raw: clean,
      year: null,
      applicationId: parseInt(numericOnly[1], 10),
      checksum: null
    };
  }
  return null;
}

module.exports = {
  buildCertificateCode,
  buildVerificationDigest,
  computeCredentialHmac,
  parseCredentialCode
};
