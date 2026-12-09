const Sentry = require('@sentry/node');

const dsn = (process.env.SENTRY_DSN || '').trim();
const isProd = process.env.NODE_ENV === 'production';

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.SENTRY_ENVIRONMENT || process.env.NODE_ENV || 'production',
    integrations: [
      Sentry.consoleLoggingIntegration({ levels: ['warn', 'error'] })
    ],
    tracesSampleRate: Number(
      process.env.SENTRY_TRACES_SAMPLE_RATE ?? (isProd ? 0.1 : 1.0)
    ),
    sendDefaultPii: false
  });
}

module.exports = {
  Sentry,
  isSentryEnabled: Boolean(dsn)
};
