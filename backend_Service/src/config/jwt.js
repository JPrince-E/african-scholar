const crypto = require('crypto');

const FALLBACK_DEV_SECRET = 'super_secret_jwt_key_african_scholar_2027';

if (!process.env.JWT_SECRET && process.env.NODE_ENV === 'production') {
  console.error('SECURITY WARNING: JWT_SECRET env var is not set in production! Set JWT_SECRET immediately.');
}

const EPHEMERAL_SECRET = process.env.JWT_SECRET || (
  process.env.NODE_ENV === 'test'
    ? crypto.randomBytes(32).toString('hex')
    : FALLBACK_DEV_SECRET
);

const getJwtSecret = () => process.env.JWT_SECRET || EPHEMERAL_SECRET;

module.exports = { getJwtSecret };
