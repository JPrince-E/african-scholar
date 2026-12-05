const SITE_URL = 'https://www.panafricanscholars.com';

export const slugifyText = (text = '') =>
  String(text)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const toScholarSlug = (scholar) => {
  if (!scholar || !scholar.id) return '';
  const namePart = slugifyText(
    [scholar.title, scholar.first_name, scholar.surname].filter(Boolean).join(' ')
  );
  return namePart ? `${scholar.id}-${namePart}` : String(scholar.id);
};

const upsertMeta = (attrName, attrValue, content) => {
  if (typeof document === 'undefined' || !content) return;
  let el = document.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
};

const upsertCanonical = (url) => {
  if (typeof document === 'undefined' || !url) return;
  let el = document.querySelector('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', url);
};

const upsertDynamicJsonLd = (schema) => {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById('dynamic-json-ld');
  if (!schema) {
    if (existing) existing.remove();
    return;
  }
  const el = existing || document.createElement('script');
  el.id = 'dynamic-json-ld';
  el.type = 'application/ld+json';
  el.textContent = JSON.stringify(schema);
  if (!existing) document.head.appendChild(el);
};

export const updateDocumentSeo = ({
  title,
  description,
  path = '/',
  ogType = 'website',
  noindex = false,
  jsonLd = null
}) => {
  if (typeof document === 'undefined') return;
  const cleanPath = path === '/' ? '/' : `/${String(path).replace(/^\/+/, '')}`;
  const canonicalUrl = `${SITE_URL}${cleanPath}`;

  if (title) document.title = title;
  if (description) {
    upsertMeta('name', 'description', description);
    upsertMeta('property', 'og:description', description);
    upsertMeta('name', 'twitter:description', description);
  }
  if (title) {
    upsertMeta('property', 'og:title', title);
    upsertMeta('name', 'twitter:title', title);
  }
  upsertMeta('property', 'og:type', ogType);
  upsertMeta('property', 'og:url', canonicalUrl);
  upsertMeta(
    'name',
    'robots',
    noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1'
  );
  upsertCanonical(canonicalUrl);
  upsertDynamicJsonLd(jsonLd);
};
