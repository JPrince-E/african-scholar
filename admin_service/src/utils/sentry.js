import * as Sentry from '@sentry/react';

const dsn = (import.meta.env.VITE_SENTRY_DSN || '').trim();

export function initSentry() {
  if (!dsn) return;

  Sentry.init({
    dsn,
    environment: import.meta.env.VITE_SENTRY_ENVIRONMENT || import.meta.env.MODE || 'production',
    integrations: [Sentry.browserTracingIntegration()],
    tracesSampleRate: Number(import.meta.env.VITE_SENTRY_TRACES_SAMPLE_RATE || 0.2),
    sendDefaultPii: false
  });
}

export { Sentry };
