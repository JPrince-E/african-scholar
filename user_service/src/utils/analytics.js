/**
 * Lightweight Google Analytics (GA4) helper for SPA page views and key events.
 */

export function trackPageView(pagePath, pageTitle) {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') return;
  try {
    window.gtag('event', 'page_view', {
      page_path: pagePath || window.location.pathname,
      page_title: pageTitle || document.title,
      page_location: window.location.href
    });
  } catch (_) {
    // Non-blocking analytics failure
  }
}

export function trackEvent(eventName, params = {}) {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function' || !eventName) return;
  try {
    window.gtag('event', eventName, params);
  } catch (_) {
    // Non-blocking analytics failure
  }
}
