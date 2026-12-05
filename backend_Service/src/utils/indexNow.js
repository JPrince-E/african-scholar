const INDEXNOW_KEY = (process.env.INDEXNOW_KEY || '7b8f9c2a4d1e6f0a3c5b7d9e1f2a4c6b').trim();

const RAW_SITE_URL = (
  process.env.CANONICAL_SITE_URL ||
  process.env.USER_CLIENT_URL ||
  'https://www.panafricanscholars.com'
).replace(/\/+$/, '');

const SITE_URL =
  RAW_SITE_URL === 'https://panafricanscholars.com'
    ? 'https://www.panafricanscholars.com'
    : RAW_SITE_URL;

const SITE_HOST = (() => {
  try {
    return new URL(SITE_URL).host;
  } catch {
    return 'www.panafricanscholars.com';
  }
})();

const normalizeAbsoluteUrl = (pathOrUrl = '/') => {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const cleanPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${SITE_URL}${cleanPath}`;
};

/**
 * Notify Bing / ChatGPT Search / Yandex via IndexNow without blocking caller flows.
 */
const submitIndexNow = async (pathsOrUrls = []) => {
  if (process.env.NODE_ENV === 'test' || !INDEXNOW_KEY) return { skipped: true };

  const urlList = [...new Set((Array.isArray(pathsOrUrls) ? pathsOrUrls : [pathsOrUrls]).filter(Boolean))]
    .map(normalizeAbsoluteUrl)
    .slice(0, 100);

  if (urlList.length === 0) return { skipped: true };

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000);

    const response = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      signal: controller.signal,
      body: JSON.stringify({
        host: SITE_HOST,
        key: INDEXNOW_KEY,
        keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`,
        urlList
      })
    });

    clearTimeout(timeoutId);
    return { ok: response.ok, status: response.status, count: urlList.length };
  } catch (error) {
    console.warn('IndexNow submission skipped/failed:', error.message);
    return { ok: false, error: error.message };
  }
};

module.exports = {
  INDEXNOW_KEY,
  SITE_URL,
  SITE_HOST,
  submitIndexNow
};
