import * as Sentry from '@sentry/react';

const dsn = (import.meta.env.VITE_SENTRY_DSN || '').trim();
const defaultRate = import.meta.env.DEV ? 1.0 : 0.1;

export function initSentry() {
  if (!dsn) return;

  Sentry.init({
    dsn,
    environment: import.meta.env.VITE_SENTRY_ENVIRONMENT || import.meta.env.MODE || 'production',
    integrations: [
      Sentry.browserTracingIntegration(),
      Sentry.replayIntegration(),
      Sentry.consoleLoggingIntegration({ levels: ['warn', 'error'] })
    ],
    tracesSampleRate: Number(import.meta.env.VITE_SENTRY_TRACES_SAMPLE_RATE ?? defaultRate),
    tracePropagationTargets: [
      /^\//,
      /^http:\/\/localhost:5000\/api/,
      /^https:\/\/african-scholar-production\.up\.railway\.app\/api/
    ],
    replaysSessionSampleRate: 0.1,
    replaysOnErrorSampleRate: 1.0,
    skipBrowserExtensionCheck: true,
    sendDefaultPii: false
  });
}

export { Sentry };
