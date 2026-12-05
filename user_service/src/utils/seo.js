export const SITE_URL = 'https://www.panafricanscholars.com';
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og-cover.jpg`;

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

export const toCountrySlug = (country = '') => slugifyText(country);
export const toUniversitySlug = (university = '') => slugifyText(university);
export const toDisciplineSlug = (discipline = '') => slugifyText(discipline);

export const buildBreadcrumbSchema = (items = []) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((item, idx) => ({
    '@type': 'ListItem',
    position: idx + 1,
    name: item.name,
    item: item.url.startsWith('http') ? item.url : `${SITE_URL}${item.url}`
  }))
});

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
  if (!schema || (Array.isArray(schema) && schema.length === 0)) {
    if (existing) existing.remove();
    return;
  }
  const el = existing || document.createElement('script');
  el.id = 'dynamic-json-ld';
  el.type = 'application/ld+json';

  if (Array.isArray(schema)) {
    el.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': schema.map((item) => {
        if (!item || typeof item !== 'object') return item;
        const { '@context': _ignored, ...rest } = item;
        return rest;
      })
    });
  } else {
    el.textContent = JSON.stringify(schema);
  }

  if (!existing) document.head.appendChild(el);
};

export const updateDocumentSeo = ({
  title,
  description,
  path = '/',
  ogType = 'website',
  ogImage = DEFAULT_OG_IMAGE,
  noindex = false,
  jsonLd = null
}) => {
  if (typeof document === 'undefined') return;
  const cleanPath = path === '/' ? '/' : `/${String(path).replace(/^\/+/, '')}`;
  const canonicalUrl = `${SITE_URL}${cleanPath}`;
  const resolvedImage = ogImage || DEFAULT_OG_IMAGE;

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
  upsertMeta('property', 'og:image', resolvedImage);
  upsertMeta('name', 'twitter:image', resolvedImage);
  if (resolvedImage === DEFAULT_OG_IMAGE) {
    upsertMeta('property', 'og:image:width', '1344');
    upsertMeta('property', 'og:image:height', '768');
  }
  upsertMeta(
    'name',
    'robots',
    noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1'
  );
  upsertCanonical(canonicalUrl);
  upsertDynamicJsonLd(jsonLd);
};
