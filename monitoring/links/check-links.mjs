#!/usr/bin/env node

const BASE_WEB = (process.env.BASE_WEB_URL || 'https://www.panafricanscholars.com').replace(/\/+$/, '');
const BASE_API = (process.env.BASE_API_URL || 'https://african-scholar-production.up.railway.app').replace(/\/+$/, '');
const MAX_URLS = Number(process.env.LINK_CHECK_LIMIT || 50);

const BOT_UA = 'Googlebot/2.1 (+http://www.google.com/bot.html)';

async function checkUrl(url, options = {}) {
  const method = options.method || 'GET';
  const headers = {
    'User-Agent': options.userAgent || 'PanAfricanScholars-LinkChecker/1.0',
    ...(options.headers || {})
  };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(url, {
      method,
      headers,
      redirect: 'follow',
      signal: controller.signal
    });
    const body = options.readText ? await res.text() : '';
    return { url, status: res.status, ok: res.status >= 200 && res.status < 400, body };
  } catch (err) {
    return { url, status: 0, ok: false, error: err.message, body: '' };
  } finally {
    clearTimeout(timeout);
  }
}

function extractXmlLocs(xmlText) {
  const matches = [];
  const regex = /<loc>(.*?)<\/loc>/gi;
  let m;
  while ((m = regex.exec(xmlText)) !== null) {
    const raw = m[1].trim();
    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      matches.push(raw);
    }
  }
  return Array.from(new Set(matches));
}

function extractAssetAndInternalLinks(htmlText, origin) {
  const links = new Set();
  const attrRegex = /(?:href|src)=["']([^"'#]+)["']/gi;
  let m;
  while ((m = attrRegex.exec(htmlText)) !== null) {
    const raw = m[1].trim();
    if (!raw || raw.startsWith('mailto:') || raw.startsWith('tel:') || raw.startsWith('javascript:') || raw.startsWith('data:')) {
      continue;
    }
    try {
      const resolved = new URL(raw, origin);
      if (resolved.origin === origin) {
        links.add(resolved.href);
      }
    } catch (_) {
      // Ignore malformed relative attributes
    }
  }
  return Array.from(links);
}

async function main() {
  const coreUrls = [
    `${BASE_WEB}/`,
    `${BASE_WEB}/directory`,
    `${BASE_WEB}/awards`,
    `${BASE_WEB}/methodology`,
    `${BASE_WEB}/verify`,
    `${BASE_WEB}/contact`,
    `${BASE_WEB}/terms`,
    `${BASE_WEB}/privacy`,
    `${BASE_WEB}/robots.txt`,
    `${BASE_WEB}/sitemap.xml`,
    `${BASE_WEB}/llms.txt`,
    `${BASE_WEB}/.well-known/ard.json`,
    `${BASE_API}/`,
    `${BASE_API}/api/health`
  ];

  const sitemapRes = await checkUrl(`${BASE_WEB}/sitemap.xml`, { readText: true });
  const sitemapUrls = sitemapRes.ok ? extractXmlLocs(sitemapRes.body) : [];

  const targetUrls = Array.from(new Set([...coreUrls, ...sitemapUrls])).slice(0, MAX_URLS);
  const discoveredInternalLinks = new Set();
  const failures = [];
  let checkedCount = 0;

  for (const url of targetUrls) {
    const isWeb = url.startsWith(BASE_WEB) && !url.endsWith('.xml') && !url.endsWith('.txt') && !url.endsWith('.json');
    const result = await checkUrl(url, {
      userAgent: isWeb ? BOT_UA : 'PanAfricanScholars-LinkChecker/1.0',
      readText: url === `${BASE_WEB}/` || url === `${BASE_WEB}/directory` || url === `${BASE_WEB}/contact`
    });
    checkedCount += 1;
    if (!result.ok) {
      failures.push(result);
    } else if (result.body) {
      for (const link of extractAssetAndInternalLinks(result.body, BASE_WEB)) {
        if (!targetUrls.includes(link)) {
          discoveredInternalLinks.add(link);
        }
      }
    }
  }

  for (const extraUrl of Array.from(discoveredInternalLinks).slice(0, 25)) {
    const result = await checkUrl(extraUrl, { userAgent: BOT_UA });
    checkedCount += 1;
    if (!result.ok) {
      failures.push(result);
    }
  }

  console.log(`Checked ${checkedCount} URLs (${sitemapUrls.length} discovered in sitemap.xml).`);
  if (failures.length > 0) {
    console.error('Broken links detected:');
    for (const fail of failures) {
      console.error(` - [${fail.status || 'ERR'}] ${fail.url}${fail.error ? ` (${fail.error})` : ''}`);
    }
    process.exit(1);
  }

  console.log('All checked pages, endpoints, and internal assets returned 2xx/3xx.');
}

main();
