import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';
import { initSentry, Sentry } from './utils/sentry';

initSentry();

if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    const key = 'pas_chunk_reload_at';
    const lastReload = Number(sessionStorage.getItem(key) || 0);
    if (!lastReload || Date.now() - lastReload > 15000) {
      event.preventDefault();
      sessionStorage.setItem(key, String(Date.now()));
      window.location.reload();
    }
  });
}

const FallbackError = () => (
  <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
    <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-3 shadow-sm">
      <h1 className="text-lg font-bold text-slate-900">Something went wrong</h1>
      <p className="text-sm text-slate-600">An unexpected error occurred while rendering this page.</p>
      <button
        type="button"
        onClick={() => {
          sessionStorage.removeItem('pas_chunk_reload_at');
          window.location.reload();
        }}
        className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition"
      >
        Reload Page
      </button>
    </div>
  </div>
);

createRoot(document.getElementById('root'), {
  onUncaughtError: Sentry.reactErrorHandler(),
  onCaughtError: Sentry.reactErrorHandler(),
  onRecoverableError: Sentry.reactErrorHandler()
}).render(
  <StrictMode>
    <Sentry.ErrorBoundary fallback={<FallbackError />}>
      <App />
    </Sentry.ErrorBoundary>
  </StrictMode>
);
