const Sentry = require('@sentry/node');

const dsn = (process.env.SENTRY_DSN || '').trim();

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.SENTRY_ENVIRONMENT || process.env.NODE_ENV || 'production',
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE || 0.2),
    sendDefaultPii: false
  });
}

module.exports = {
  Sentry,
  isSentryEnabled: Boolean(dsn)
};
