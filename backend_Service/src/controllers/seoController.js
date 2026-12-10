const { ScholarProfile, Award, AwardApplication, User, sequelize } = require('../models');
const { UNIVERSITY_LEADERBOARD, COUNTRY_STATS } = require('../data/continentalData');
const { INDEXNOW_KEY, SITE_URL } = require('../utils/indexNow');
const {
  toScholarSlug,
  toCountrySlug,
  toUniversitySlug,
  toDisciplineSlug,
  parseScholarIdFromParam
} = require('../utils/slug');

const SITE_NAME = 'Pan-African Scholars';
const DEFAULT_OG_IMAGE = `${SITE_URL}/og-cover.jpg`;
const OG_IMAGE_WIDTH = '1344';
const OG_IMAGE_HEIGHT = '768';
const OG_IMAGE_ALT = 'Pan-African Scholars — Continental Academic Excellence Registry & Awards';

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const escapeXml = escapeHtml;

const parseArrayField = (val) => {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
};

const parseObjectField = (val) => {
  if (!val) return {};
  if (typeof val === 'object' && val !== null) return val;
  if (typeof val === 'string') {
    try {
      return JSON.parse(val);
    } catch {
      return {};
    }
  }
  return {};
};

const AWARD_FAQS = [
  {
    question: 'What award categories exist on Pan-African Scholars?',
    answer:
      'Pan-African Scholars offers two main categories for the 2027 Honors cycle: the Professorial Category (for Assistant, Associate, and Full Professors) and the Doctoral Category (for Ph.D. and D.Sc. scholars). Each category has National, Continental (Africa), and Global tiers.'
  },
  {
    question: 'What are the prize honoraria for the 2027 Pan-African Scholars Awards?',
    answer:
      'In the Professorial Category, prizes are $5,000 (National), $15,000 (Continental), and $30,000 (Global). In the Doctoral (PhD) Category, prizes are $2,500 (National), $7,500 (African Continental), and $15,000 (Global), alongside commemorative plaques, insignia, and podcast/media features.'
  },
  {
    question: 'How much does it cost to register as a scholar on Pan-African Scholars?',
    answer:
      'For the inaugural 2027 academic cycle, registration is $0.00 (100% waived via a 1-Year Free Trial) for newly registered scholars, after which the standard annual award application fee is $1.00 USD.'
  },
  {
    question: 'How are Pan-African Scholars award funds allocated?',
    answer:
      'Under the General Award Conditions, 70% of the award allocation goes directly to the honored beneficiary and 30% is earmarked to support scholarly research activities and investigations.'
  },
  {
    question: 'How can someone verify a Pan-African Scholars laureate certificate?',
    answer:
      'Anyone can verify a laureate credential publicly at https://www.panafricanscholars.com/verify using the official verification code printed on the certificate (for example, AS-2027-0001).'
  }
];

const METHODOLOGY_FAQS = [
  {
    question: 'How does Pan-African Scholars verify faculty metrics and publications?',
    answer:
      'Faculty profiles combine institutional academic emails, Google Scholar citation and h-index/i10-index records, DOI and ORCID publication metadata lookups, Ph.D./M.Sc. supervision tallies, and confidential peer referee endorsements audited by the Continental Academic Council.'
  },
  {
    question: 'What bibliometric thresholds apply to Global, Continental, and National tiers?',
    answer:
      'Benchmark requirements scale with geographic scope: National tiers prioritize peer-reviewed national output, grants, and graduate supervision; Continental tiers require pan-African conference participation and regional citations; Global tiers evaluate high-impact Q1/Q2 journals, high Impact Factor (IF > 10) outputs, and worldwide cross-continental citations.'
  },
  {
    question: 'Which African countries are covered in the registry?',
    answer:
      'Pan-African Scholars covers all 54 sovereign African nations across North, West, East, Central, and Southern Africa, tracking both university-level excellence and individual scholar achievements.'
  }
];

const getOrganizationSchema = () => ({
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: SITE_NAME,
  url: SITE_URL,
  logo: `${SITE_URL}/pwa-icon.svg`,
  sameAs: [
    'https://www.linkedin.com/showcase/pan-african-scholar/',
    'https://x.com/panafrischolar'
  ],
  description:
    'Pan-African registry tracking university professors, doctoral scholars (Ph.D. / D.Sc.), research citations, and academic awards across 54 African countries.',
  parentOrganization: {
    '@type': 'Organization',
    name: 'Bluespectrum Innovative Limited',
    url: 'https://bluespectruminnovative.com/'
  }
});

const getWebsiteSchema = () => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: SITE_NAME,
  url: SITE_URL,
  potentialAction: {
    '@type': 'SearchAction',
    target: `${SITE_URL}/directory?search={search_term_string}`,
    'query-input': 'required name=search_term_string'
  }
});

const getBreadcrumbSchema = (items = []) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((item, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: item.name,
    item: item.url
  }))
});

const getDatasetSchema = (scholarCount = 0) => ({
  '@context': 'https://schema.org',
  '@type': 'Dataset',
  name: 'Pan-African Scholars Continental Academic Impact Registry',
  description: `Structured directory of ${scholarCount} verified African faculty profiles, citations, Google Scholar h-index scores, research disciplines, and institutional benchmarks across 54 African countries.`,
  url: `${SITE_URL}/directory`,
  creator: {
    '@type': 'Organization',
    name: SITE_NAME,
    url: SITE_URL
  },
  spatialCoverage: 'Africa',
  temporalCoverage: '2026/2027',
  license: `${SITE_URL}/terms`,
  variableMeasured: ['Citations Count', 'Publications Count', 'Google Scholar h-index', 'i10-index', 'Ph.D. Graduates Supervised']
});

const toPublicScholarDto = (s, laureates = []) => {
  const presentPositions = parseArrayField(s.present_positions);
  const pastPositions = parseArrayField(s.past_positions);
  const communityActivities = parseArrayField(s.community_impact_activities);
  const avatarUrl = s.user?.avatar_url && /^https?:\/\//i.test(s.user.avatar_url) && !s.user.avatar_url.includes('unsplash')
    ? s.user.avatar_url
    : null;

  return {
    id: s.id,
    user_id: s.user_id,
    slug: toScholarSlug(s),
    title: s.title,
    highest_degree: s.highest_degree,
    first_name: s.first_name,
    initials: s.initials,
    surname: s.surname,
    full_name: `${s.title} ${s.first_name}${s.initials ? ` ${s.initials}` : ''} ${s.surname}`,
    nationality: s.nationality || s.country,
    university_name: s.university_name,
    university_slug: toUniversitySlug(s.university_name),
    campus: s.campus,
    city: s.city,
    country: s.country,
    country_slug: toCountrySlug(s.country),
    discipline: s.discipline,
    discipline_slug: toDisciplineSlug(s.discipline),
    research_focus: s.research_focus,
    bio: s.bio,
    present_positions: presentPositions,
    past_positions: pastPositions,
    community_impact_activities: communityActivities,
    citations_count: Number(s.citations_count || 0),
    publications_count: Number(s.publications_count || 0),
    google_h_index: Number(s.google_h_index || 0),
    google_i10_index: Number(s.google_i10_index || 0),
    phd_count: Number(s.phd_count || 0),
    msc_count: Number(s.msc_count || 0),
    awards_count: Number(s.awards_count || 0),
    grants_count: Number(s.grants_count || 0),
    patents_count: Number(s.patents_count || 0),
    avatar_url: avatarUrl,
    updatedAt: s.updatedAt,
    laureates
  };
};

const SEO_CACHE_TTL_MS = 10 * 60 * 1000;
let catalogCache = null;
let sitemapCache = null;

exports.clearSeoCache = () => {
  catalogCache = null;
  sitemapCache = null;
};

const sendPublicSeo = (res, contentType, body, status = 200) => {
  res.removeHeader('Vary');
  res.removeHeader('Access-Control-Allow-Credentials');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Content-Type', contentType);
  res.setHeader('Cache-Control', 'public, max-age=1800, s-maxage=3600, stale-while-revalidate=86400');
  return res.status(status).send(body);
};

const getSafeSeoUserAvatarAttr = () => {
  const col = sequelize.getDialect() === 'postgres' ? '"user"."avatar_url"' : '`user`.`avatar_url`';
  return [
    sequelize.literal(`CASE WHEN ${col} LIKE 'data:image/%' THEN NULL ELSE ${col} END`),
    'avatar_url'
  ];
};

let catalogInFlight = null;

const buildHubCatalog = async () => {
  if (catalogCache && Date.now() - catalogCache.timestamp < SEO_CACHE_TTL_MS) {
    return catalogCache.data;
  }
  if (catalogInFlight) {
    return catalogInFlight;
  }

  catalogInFlight = (async () => {
    const [scholarRows, awardedApps] = await Promise.all([
      ScholarProfile.findAll({
        include: [{ model: User, as: 'user', attributes: ['id', getSafeSeoUserAvatarAttr(), 'is_verified'] }],
        order: [['citations_count', 'DESC']]
      }),
      AwardApplication.findAll({
        where: { status: ['AWARDED', 'APPROVED'] },
        include: [{ model: Award, as: 'award' }],
        order: [['id', 'ASC']]
      })
    ]);

    const laureatesByUserId = new Map();
    for (const app of awardedApps) {
      const list = laureatesByUserId.get(app.user_id) || [];
      list.push({
        applicationId: app.id,
        status: app.status,
        certificateCode: `AS-2027-${String(app.id).padStart(4, '0')}`,
        awardTitle: app.award?.title || 'Pan-African Academic Award',
        tier: app.award?.tier || 'CONTINENTAL',
        category: app.award?.category || 'PROFESSORIAL',
        edition: '2027 Academic Excellence Cycle'
      });
      laureatesByUserId.set(app.user_id, list);
    }

    const scholars = scholarRows.map((s) => toPublicScholarDto(s, laureatesByUserId.get(s.user_id) || []));

    // Build Country Hubs (all 54 nations from COUNTRY_STATS + any additional registered countries)
    const countryMap = new Map();
  for (const [countryName, stats] of Object.entries(COUNTRY_STATS)) {
    const slug = toCountrySlug(countryName);
    countryMap.set(slug, {
      name: countryName,
      slug,
      stats,
      scholars: [],
      totalCitations: 0,
      avgHIndex: 0,
      universities: new Set(),
      disciplines: new Set()
    });
  }

  // Build University Hubs (leaderboard + registered universities)
  const universityMap = new Map();
  for (const uni of UNIVERSITY_LEADERBOARD) {
    const slug = toUniversitySlug(uni.name);
    universityMap.set(slug, {
      name: uni.name,
      slug,
      country: uni.country,
      countrySlug: toCountrySlug(uni.country),
      countryCode: uni.countryCode,
      benchmark: uni,
      scholars: [],
      totalCitations: 0,
      avgHIndex: 0,
      disciplines: new Set()
    });
  }

  // Build Discipline Hubs
  const disciplineMap = new Map();

  for (const s of scholars) {
    // Country
    if (s.country) {
      const cSlug = s.country_slug;
      if (!countryMap.has(cSlug)) {
        countryMap.set(cSlug, {
          name: s.country,
          slug: cSlug,
          stats: null,
          scholars: [],
          totalCitations: 0,
          avgHIndex: 0,
          universities: new Set(),
          disciplines: new Set()
        });
      }
      const cEntry = countryMap.get(cSlug);
      cEntry.scholars.push(s);
      cEntry.totalCitations += s.citations_count;
      if (s.university_name) cEntry.universities.add(s.university_name);
      if (s.discipline) cEntry.disciplines.add(s.discipline);
    }

    // University
    if (s.university_name) {
      const uSlug = s.university_slug;
      if (!universityMap.has(uSlug)) {
        universityMap.set(uSlug, {
          name: s.university_name,
          slug: uSlug,
          country: s.country,
          countrySlug: s.country_slug,
          countryCode: COUNTRY_STATS[s.country]?.countryCode || '',
          benchmark: null,
          scholars: [],
          totalCitations: 0,
          avgHIndex: 0,
          disciplines: new Set()
        });
      }
      const uEntry = universityMap.get(uSlug);
      uEntry.scholars.push(s);
      uEntry.totalCitations += s.citations_count;
      if (s.discipline) uEntry.disciplines.add(s.discipline);
    }

    // Discipline
    if (s.discipline) {
      const dSlug = s.discipline_slug;
      if (!disciplineMap.has(dSlug)) {
        disciplineMap.set(dSlug, {
          name: s.discipline,
          slug: dSlug,
          scholars: [],
          totalCitations: 0,
          avgHIndex: 0,
          countries: new Set(),
          universities: new Set()
        });
      }
      const dEntry = disciplineMap.get(dSlug);
      dEntry.scholars.push(s);
      dEntry.totalCitations += s.citations_count;
      if (s.country) dEntry.countries.add(s.country);
      if (s.university_name) dEntry.universities.add(s.university_name);
    }
  }

  for (const mapRef of [countryMap, universityMap, disciplineMap]) {
    for (const entry of mapRef.values()) {
      const count = entry.scholars.length;
      entry.avgHIndex = count
        ? Math.round((entry.scholars.reduce((acc, item) => acc + item.google_h_index, 0) / count) * 10) / 10
        : 0;
    }
  }

    const data = { scholars, countryMap, universityMap, disciplineMap, laureatesByUserId };
    catalogCache = { timestamp: Date.now(), data };
    return data;
  })();

  try {
    return await catalogInFlight;
  } finally {
    catalogInFlight = null;
  }
};

const renderHtmlPage = ({
  title,
  description,
  canonicalUrl,
  ogType = 'website',
  ogImage = DEFAULT_OG_IMAGE,
  noindex = false,
  jsonLd = [],
  bodyHtml = ''
}) => {
  const safeTitle = escapeHtml(title);
  const safeDesc = escapeHtml(description);
  const safeCanonical = escapeHtml(canonicalUrl);
  const safeImage = escapeHtml(ogImage || DEFAULT_OG_IMAGE);
  const robotsMeta = noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1';

  const jsonLdScripts = (Array.isArray(jsonLd) ? jsonLd : [jsonLd])
    .filter(Boolean)
    .map((item) => `<script type="application/ld+json">${JSON.stringify(item).replace(/</g, '\\u003c')}</script>`)
    .join('\n  ');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <meta name="description" content="${safeDesc}" />
  <meta name="robots" content="${robotsMeta}" />
  <link rel="canonical" href="${safeCanonical}" />
  <meta property="og:site_name" content="${SITE_NAME}" />
  <meta property="og:type" content="${escapeHtml(ogType)}" />
  <meta property="og:title" content="${safeTitle}" />
  <meta property="og:description" content="${safeDesc}" />
  <meta property="og:url" content="${safeCanonical}" />
  <meta property="og:image" content="${safeImage}" />
  <meta property="og:image:width" content="${OG_IMAGE_WIDTH}" />
  <meta property="og:image:height" content="${OG_IMAGE_HEIGHT}" />
  <meta property="og:image:alt" content="${escapeHtml(OG_IMAGE_ALT)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:site" content="@panafrischolar" />
  <meta name="twitter:title" content="${safeTitle}" />
  <meta name="twitter:description" content="${safeDesc}" />
  <meta name="twitter:image" content="${safeImage}" />
  ${jsonLdScripts}
</head>
<body>
  <header>
    <nav aria-label="Primary Navigation">
      <a href="${SITE_URL}/">Pan-African Scholars</a> |
      <a href="${SITE_URL}/directory">Scholars Directory</a> |
      <a href="${SITE_URL}/awards">2027 Academic Awards</a> |
      <a href="${SITE_URL}/methodology">Methodology &amp; Verification</a> |
      <a href="${SITE_URL}/verify">Verify Certificate</a> |
      <a href="${SITE_URL}/contact">Contact &amp; Support</a> |
      <a href="${SITE_URL}/terms">Terms &amp; Conditions</a> |
      <a href="${SITE_URL}/privacy">Privacy Policy</a>
    </nav>
  </header>
  <main>
    ${bodyHtml}
  </main>
  <footer>
    <p>&copy; 2027 Pan-African Scholars Platform. Operated by Bluespectrum Innovative Limited. <a href="https://www.linkedin.com/showcase/pan-african-scholar/" rel="noopener noreferrer">LinkedIn</a> | <a href="https://x.com/panafrischolar" rel="noopener noreferrer">X (@panafrischolar)</a></p>
  </footer>
</body>
</html>`;
};

const renderScholarListHtml = (scholars) =>
  scholars.length
    ? `<ul>${scholars
        .map(
          (s) =>
            `<li><a href="${SITE_URL}/scholar/${s.slug}">${escapeHtml(s.full_name)} (${escapeHtml(s.highest_degree)})</a> — <a href="${SITE_URL}/university/${s.university_slug}">${escapeHtml(s.university_name)}</a>, <a href="${SITE_URL}/country/${s.country_slug}">${escapeHtml(s.country)}</a> | <a href="${SITE_URL}/discipline/${s.discipline_slug}">${escapeHtml(s.discipline)}</a> | ${s.citations_count.toLocaleString()} citations, h-index ${s.google_h_index}</li>`
        )
        .join('\n')}</ul>`
    : '<p>No verified faculty profiles recorded in this segment yet.</p>';

exports.getIndexNowKey = (req, res) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  return res.status(200).send(INDEXNOW_KEY);
};

exports.getSitemapXml = async (req, res) => {
  try {
    if (sitemapCache && Date.now() - sitemapCache.timestamp < SEO_CACHE_TTL_MS) {
      return sendPublicSeo(res, 'application/xml; charset=utf-8', sitemapCache.xml);
    }

    const { scholars, countryMap, universityMap, disciplineMap } = await buildHubCatalog();
    const today = new Date().toISOString().split('T')[0];

    const staticRoutes = [
      { loc: `${SITE_URL}/`, changefreq: 'daily', priority: '1.0', lastmod: today },
      { loc: `${SITE_URL}/directory`, changefreq: 'daily', priority: '0.9', lastmod: today },
      { loc: `${SITE_URL}/awards`, changefreq: 'weekly', priority: '0.9', lastmod: today },
      { loc: `${SITE_URL}/methodology`, changefreq: 'monthly', priority: '0.85', lastmod: today },
      { loc: `${SITE_URL}/verify`, changefreq: 'weekly', priority: '0.7', lastmod: today },
      { loc: `${SITE_URL}/contact`, changefreq: 'monthly', priority: '0.6', lastmod: today },
      { loc: `${SITE_URL}/terms`, changefreq: 'monthly', priority: '0.4', lastmod: today },
      { loc: `${SITE_URL}/privacy`, changefreq: 'monthly', priority: '0.4', lastmod: today }
    ];

    const scholarRoutes = scholars.slice(0, 5000).map((s) => ({
      loc: `${SITE_URL}/scholar/${s.slug}`,
      changefreq: 'weekly',
      priority: '0.85',
      lastmod: s.updatedAt ? new Date(s.updatedAt).toISOString().split('T')[0] : today
    }));

    const countryRoutes = [...countryMap.values()].map((c) => ({
      loc: `${SITE_URL}/country/${c.slug}`,
      changefreq: 'weekly',
      priority: c.scholars.length > 0 ? '0.8' : '0.65',
      lastmod: today
    }));

    const universityRoutes = [...universityMap.values()].map((u) => ({
      loc: `${SITE_URL}/university/${u.slug}`,
      changefreq: 'weekly',
      priority: u.benchmark || u.scholars.length > 0 ? '0.8' : '0.65',
      lastmod: today
    }));

    const disciplineRoutes = [...disciplineMap.values()].map((d) => ({
      loc: `${SITE_URL}/discipline/${d.slug}`,
      changefreq: 'weekly',
      priority: '0.75',
      lastmod: today
    }));

    const allUrls = [
      ...staticRoutes,
      ...scholarRoutes,
      ...countryRoutes,
      ...universityRoutes,
      ...disciplineRoutes
    ]
      .map(
        (u) => `  <url>
    <loc>${escapeXml(u.loc)}</loc>
    <lastmod>${escapeXml(u.lastmod)}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
      )
      .join('\n');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allUrls}
</urlset>`;

    sitemapCache = { timestamp: Date.now(), xml };
    return sendPublicSeo(res, 'application/xml; charset=utf-8', xml);
  } catch (error) {
    console.error('Sitemap generation error:', error);
    return res.status(500).send('Error generating sitemap');
  }
};

exports.getLlmsTxt = async (req, res) => {
  try {
    const [{ scholars, universityMap, disciplineMap }, activeAwards] = await Promise.all([
      buildHubCatalog(),
      Award.findAll({
        where: { is_active: true },
        order: [['category', 'ASC'], ['id', 'ASC']]
      })
    ]);

    const awardLines = activeAwards.map((a) => {
      const val = parseObjectField(a.award_value);
      return `- **${a.title}** (${a.category} / ${a.tier}): ${val.prize_amount || 'Honorarium'}. ${a.description || ''}`;
    });

    const topUniversities = [...universityMap.values()]
      .filter((u) => u.benchmark)
      .sort((a, b) => a.benchmark.rank - b.benchmark.rank)
      .map(
        (u) =>
          `- [#${u.benchmark.rank} ${u.name}](${SITE_URL}/university/${u.slug}) (${u.country}) — Impact Score: ${u.benchmark.impactScore} | Laureates: ${u.benchmark.laureatesCount} | Top Discipline: ${u.benchmark.topDiscipline}`
      );

    const activeDisciplines = [...disciplineMap.values()].map(
      (d) => `- [${d.name}](${SITE_URL}/discipline/${d.slug}) (${d.scholars.length} scholars)`
    );

    const scholarLines = scholars.slice(0, 15).map(
      (s) =>
        `- [${s.full_name} (${s.highest_degree})](${SITE_URL}/scholar/${s.slug}) — ${s.university_name}, ${s.country} | Discipline: ${s.discipline} | Citations: ${s.citations_count} | h-index: ${s.google_h_index}`
    );

    const faqLines = [...AWARD_FAQS, ...METHODOLOGY_FAQS]
      .map((f) => `### ${f.question}\n${f.answer}`)
      .join('\n\n');

    const md = `# Pan-African Scholars

> Pan-African Scholars (${SITE_URL}) is a continental academic excellence registry and awards platform tracking university professors and doctoral scholars (Ph.D. / D.Sc.), research citations, h-index metrics, and peer-reviewed academic honors across 54 African countries. Operated by Bluespectrum Innovative Limited.

For complete methodology documentation, all 54 national hubs, and full registry summaries, see [llms-full.txt](${SITE_URL}/llms-full.txt).

## Core Public Pages
- [Home & Registry Overview](${SITE_URL}/): Search scholars, explore the 54-country academic footprint, and browse the Top 10 African University Impact Index.
- [Scholars Directory](${SITE_URL}/directory): Search and filter ${scholars.length} registered faculty profiles by country, university, academic category, and citation tier.
- [2027 Academic Awards & Criteria](${SITE_URL}/awards): Official Professorial and Doctoral award tiers ($2,500–$30,000 USD), benchmark rules, and general award conditions.
- [Verification & Ranking Methodology](${SITE_URL}/methodology): Transparent bibliometric verification workflow (Google Scholar, DOI/ORCID checks, peer referee endorsements, and Continental Academic Council audits).
- [Laureate & Certificate Verification](${SITE_URL}/verify): Public registry to verify Pan-African Scholars laureate certificates by verification code.
- [Full Knowledge Digest (llms-full.txt)](${SITE_URL}/llms-full.txt): Single-file complete Markdown knowledge base.

## Top 10 African University Impact Index
${topUniversities.join('\n')}

## Academic Discipline Hubs
${activeDisciplines.length ? activeDisciplines.join('\n') : 'All African research disciplines indexed in directory.'}

## 2027 Academic Award Tiers
${awardLines.join('\n')}

## Frequently Asked Questions
${faqLines}

## Featured Verified Scholar Profiles
${scholarLines.length ? scholarLines.join('\n') : 'No scholar profiles published yet.'}
`;

    return sendPublicSeo(res, 'text/plain; charset=utf-8', md);
  } catch (error) {
    console.error('llms.txt generation error:', error);
    return res.status(500).send('Error generating llms.txt');
  }
};

exports.getLlmsFullTxt = async (req, res) => {
  try {
    const [{ scholars, countryMap, universityMap, disciplineMap }, activeAwards] = await Promise.all([
      buildHubCatalog(),
      Award.findAll({
        where: { is_active: true },
        order: [['category', 'ASC'], ['id', 'ASC']]
      })
    ]);

    const awardSections = activeAwards
      .map((a) => {
        const val = parseObjectField(a.award_value);
        const rules = parseArrayField(a.evaluation_index);
        const rulesMd = rules.map((r) => `  - ${r.rule} (Benchmark: ${r.benchmark || 'Council verified'})`).join('\n');
        return `### ${a.title} (${a.category} / ${a.tier})\n- Prize Honorarium: ${val.prize_amount || 'Honorarium'} (70% beneficiary / 30% research allocation)\n- Description: ${a.description || ''}\n- Evaluation Criteria:\n${rulesMd || '  - Peer-reviewed research impact evaluation'}`;
      })
      .join('\n\n');

    const uniRows = [...universityMap.values()]
      .sort((a, b) => (a.benchmark?.rank || 999) - (b.benchmark?.rank || 999) || b.totalCitations - a.totalCitations)
      .map((u) => {
        const prefix = u.benchmark ? `#${u.benchmark.rank} ` : '';
        const benchNote = u.benchmark
          ? `Impact Score: ${u.benchmark.impactScore} | Laureates: ${u.benchmark.laureatesCount} | Citations Evaluated: ${u.benchmark.citationsEvaluated} | Top Discipline: ${u.benchmark.topDiscipline}`
          : `${u.scholars.length} registered faculty | ${u.totalCitations.toLocaleString()} citations`;
        return `- [${prefix}${u.name}](${SITE_URL}/university/${u.slug}) (${u.country}) — ${benchNote}`;
      })
      .join('\n');

    const activeCountriesMd = [...countryMap.values()]
      .sort((a, b) => b.scholars.length - a.scholars.length || a.name.localeCompare(b.name))
      .map((c) => {
        const stats = c.stats;
        const summary = stats
          ? `Flagship: ${stats.flagship} | Mapped Scholars: ${stats.scholars} (${stats.professors} Professors, ${stats.phds} PhDs) | Laureates: ${stats.laureates}`
          : `${c.scholars.length} registered scholars`;
        return `- [${c.name}](${SITE_URL}/country/${c.slug}): ${summary}`;
      })
      .join('\n');

    const disciplinesMd = [...disciplineMap.values()]
      .sort((a, b) => b.totalCitations - a.totalCitations)
      .map(
        (d) =>
          `- [${d.name}](${SITE_URL}/discipline/${d.slug}): ${d.scholars.length} scholars across ${d.countries.size} African countries | Combined Citations: ${d.totalCitations.toLocaleString()} | Avg h-index: ${d.avgHIndex}`
      )
      .join('\n');

    const scholarsFullMd = scholars
      .slice(0, 100)
      .map((s) => {
        const laureateNote = s.laureates.length
          ? ` | Laureate Honors: ${s.laureates.map((l) => `${l.awardTitle} (${l.certificateCode})`).join('; ')}`
          : '';
        return `### [${s.full_name} (${s.highest_degree})](${SITE_URL}/scholar/${s.slug})
- Affiliation: ${s.university_name}, ${s.city}, ${s.country}
- Discipline: ${s.discipline}${s.research_focus ? ` | Focus: ${s.research_focus}` : ''}
- Metrics: ${s.citations_count.toLocaleString()} citations | ${s.publications_count} publications | h-index: ${s.google_h_index} | i10-index: ${s.google_i10_index} | Supervised PhDs: ${s.phd_count}, MScs: ${s.msc_count}${laureateNote}
${s.bio ? `- Summary: ${s.bio}` : ''}`;
      })
      .join('\n\n');

    const faqMd = [...AWARD_FAQS, ...METHODOLOGY_FAQS]
      .map((f) => `### ${f.question}\n${f.answer}`)
      .join('\n\n');

    const fullMd = `# Pan-African Scholars — Complete Knowledge Base (llms-full.txt)

Canonical URL: ${SITE_URL}
Operating Organization: Bluespectrum Innovative Limited (https://bluespectruminnovative.com/)
Coverage: 54 Sovereign African Countries | 2027 Honors Cycle

## 1. Platform Overview & Mission
Pan-African Scholars tracks, verifies, and celebrates university professors and doctoral researchers (Ph.D. / D.Sc.) across Africa. It provides public scholar profiles, national and institutional academic impact directories, peer-reviewed 2027 Excellence Awards, and cryptographically referenced laureate certificate verification at ${SITE_URL}/verify.

## 2. Verification & Evaluation Methodology (${SITE_URL}/methodology)
1. **Institutional & Faculty Identity Check**: Scholars submit academic rank (Dr., Assistant Prof., Associate Prof., Full Prof.), terminal degree (PhD/DSc), institutional email, university campus, and leadership history.
2. **Bibliometric Impact Metrics**: Total citations, total peer-reviewed publications, Google Scholar h-index, Google Scholar i10-index, Ph.D./M.Sc. supervision counts, patents, and research grants.
3. **DOI & ORCID Publication Grounding**: Submissions support Crossref DOI and ORCID publication metadata verification and Q1/Q2 journal quartile validation.
4. **Confidential Referee Endorsements & Jury Review**: Award nominations collect external referee evaluations and undergo Continental Academic Council scoring against transparent tier benchmarks.
5. **Financial Integrity & Award Governance**: Newly registered scholars receive a 100% waived 1-Year Free Trial ($0.00); subsequent annual nominations carry a $1.00 USD fee. All monetary honoraria follow the 70% personal / 30% research reinvestment split.

## 3. 2027 Academic Award Tiers & Benchmark Rules (${SITE_URL}/awards)
${awardSections}

## 4. University Hubs & Flagship Impact Index
${uniRows}

## 5. Country Academic Footprints (54 African Nations)
${activeCountriesMd}

## 6. Research Discipline Hubs
${disciplinesMd || 'No disciplines registered yet.'}

## 7. Frequently Asked Questions
${faqMd}

## 8. Verified Faculty Profiles Directory
${scholarsFullMd || 'No scholar profiles published yet.'}
`;

    return sendPublicSeo(res, 'text/plain; charset=utf-8', fullMd);
  } catch (error) {
    console.error('llms-full.txt generation error:', error);
    return res.status(500).send('Error generating llms-full.txt');
  }
};

exports.getHubIndex = async (req, res) => {
  try {
    const { scholars, countryMap, universityMap, disciplineMap } = await buildHubCatalog();

    const countries = [...countryMap.values()]
      .map((c) => ({
        name: c.name,
        slug: c.slug,
        registeredCount: c.scholars.length,
        totalCitations: c.totalCitations,
        avgHIndex: c.avgHIndex,
        stats: c.stats
      }))
      .sort((a, b) => b.registeredCount - a.registeredCount || a.name.localeCompare(b.name));

    const universities = [...universityMap.values()]
      .map((u) => ({
        name: u.name,
        slug: u.slug,
        country: u.country,
        countrySlug: u.countrySlug,
        registeredCount: u.scholars.length,
        totalCitations: u.totalCitations,
        avgHIndex: u.avgHIndex,
        benchmark: u.benchmark
      }))
      .sort((a, b) => (a.benchmark?.rank || 999) - (b.benchmark?.rank || 999) || b.totalCitations - a.totalCitations);

    const disciplines = [...disciplineMap.values()]
      .map((d) => ({
        name: d.name,
        slug: d.slug,
        registeredCount: d.scholars.length,
        totalCitations: d.totalCitations,
        avgHIndex: d.avgHIndex,
        countriesCount: d.countries.size
      }))
      .sort((a, b) => b.totalCitations - a.totalCitations);

    res.setHeader('Cache-Control', 'public, max-age=300');
    return res.json({
      success: true,
      totals: {
        scholars: scholars.length,
        countries: countries.length,
        universities: universities.length,
        disciplines: disciplines.length
      },
      countries,
      universities,
      disciplines
    });
  } catch (error) {
    console.error('Hub index error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.getHubDetail = async (req, res) => {
  try {
    const { type, slug } = req.params;
    const cleanSlug = toCountrySlug(slug);
    const { countryMap, universityMap, disciplineMap } = await buildHubCatalog();

    if (type === 'country') {
      const entry = countryMap.get(cleanSlug);
      if (!entry) return res.status(404).json({ success: false, message: 'Country hub not found.' });
      return res.json({
        success: true,
        type: 'country',
        hub: {
          name: entry.name,
          slug: entry.slug,
          stats: entry.stats,
          registeredCount: entry.scholars.length,
          totalCitations: entry.totalCitations,
          avgHIndex: entry.avgHIndex,
          universities: [...entry.universities].map((u) => ({ name: u, slug: toUniversitySlug(u) })),
          disciplines: [...entry.disciplines].map((d) => ({ name: d, slug: toDisciplineSlug(d) }))
        },
        scholars: entry.scholars
      });
    }

    if (type === 'university') {
      const entry = universityMap.get(cleanSlug);
      if (!entry) return res.status(404).json({ success: false, message: 'University hub not found.' });
      return res.json({
        success: true,
        type: 'university',
        hub: {
          name: entry.name,
          slug: entry.slug,
          country: entry.country,
          countrySlug: entry.countrySlug,
          benchmark: entry.benchmark,
          registeredCount: entry.scholars.length,
          totalCitations: entry.totalCitations,
          avgHIndex: entry.avgHIndex,
          disciplines: [...entry.disciplines].map((d) => ({ name: d, slug: toDisciplineSlug(d) }))
        },
        scholars: entry.scholars
      });
    }

    if (type === 'discipline') {
      const entry = disciplineMap.get(cleanSlug);
      if (!entry) return res.status(404).json({ success: false, message: 'Discipline hub not found.' });
      return res.json({
        success: true,
        type: 'discipline',
        hub: {
          name: entry.name,
          slug: entry.slug,
          registeredCount: entry.scholars.length,
          totalCitations: entry.totalCitations,
          avgHIndex: entry.avgHIndex,
          countries: [...entry.countries].map((c) => ({ name: c, slug: toCountrySlug(c) })),
          universities: [...entry.universities].map((u) => ({ name: u, slug: toUniversitySlug(u) }))
        },
        scholars: entry.scholars
      });
    }

    return res.status(404).json({ success: false, message: 'Invalid hub type.' });
  } catch (error) {
    console.error('Hub detail error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.renderForCrawler = async (req, res) => {
  try {
    const rawPath = typeof req.query.path === 'string' ? req.query.path : '/';
    const cleanPath = ('/' + rawPath.replace(/^\/+/, '').split('?')[0]).replace(/\/+$/, '') || '/';

    // 1. Individual Scholar Profile: /scholar/:slug
    if (cleanPath.startsWith('/scholar/')) {
      const slugParam = cleanPath.slice('/scholar/'.length).split('/')[0];
      const scholarId = parseScholarIdFromParam(slugParam);
      const { scholars } = await buildHubCatalog();
      const s = scholarId ? scholars.find((item) => item.id === scholarId) : null;

      if (!s) {
        return res.status(404).send(
          renderHtmlPage({
            title: `Scholar Not Found | ${SITE_NAME}`,
            description: 'The requested scholar profile could not be found in the Pan-African Scholars Registry.',
            canonicalUrl: `${SITE_URL}${cleanPath}`,
            noindex: true,
            bodyHtml: `<h1>Scholar Profile Not Found</h1><p>This scholar record does not exist. Browse the <a href="${SITE_URL}/directory">Scholars Directory</a>.</p>`
          })
        );
      }

      const canonicalUrl = `${SITE_URL}/scholar/${s.slug}`;
      const bioSummary = s.bio
        ? s.bio.slice(0, 155).trim()
        : `${s.full_name} (${s.highest_degree}) in ${s.discipline} at ${s.university_name}, ${s.country}. Citations: ${s.citations_count}, h-index: ${s.google_h_index}.`;

      const personSchema = {
        '@context': 'https://schema.org',
        '@type': 'Person',
        name: s.full_name,
        honorificPrefix: s.title,
        jobTitle: s.present_positions[0] || `${s.title} (${s.highest_degree})`,
        description: s.bio || bioSummary,
        url: canonicalUrl,
        ...(s.avatar_url ? { image: s.avatar_url } : {}),
        nationality: s.nationality,
        affiliation: {
          '@type': 'CollegeOrUniversity',
          name: s.university_name,
          url: `${SITE_URL}/university/${s.university_slug}`,
          address: {
            '@type': 'PostalAddress',
            addressLocality: s.city,
            addressCountry: s.country
          }
        },
        knowsAbout: [s.discipline, s.research_focus].filter(Boolean),
        ...(s.laureates.length
          ? {
              award: s.laureates.map((l) => `${l.awardTitle} (${l.edition})`),
              hasCredential: s.laureates.map((l) => ({
                '@type': 'EducationalOccupationalCredential',
                credentialCategory: l.tier,
                name: l.awardTitle,
                identifier: l.certificateCode,
                url: `${SITE_URL}/verify/${l.certificateCode}`
              }))
            }
          : {})
      };

      const breadcrumbSchema = getBreadcrumbSchema([
        { name: 'Home', url: `${SITE_URL}/` },
        { name: 'Scholars Directory', url: `${SITE_URL}/directory` },
        { name: s.country, url: `${SITE_URL}/country/${s.country_slug}` },
        { name: s.university_name, url: `${SITE_URL}/university/${s.university_slug}` },
        { name: s.full_name, url: canonicalUrl }
      ]);

      const laureateSectionHtml = s.laureates.length
        ? `<section><h2>Verified Academic Honors &amp; Certificates</h2><ul>${s.laureates
            .map(
              (l) =>
                `<li>${escapeHtml(l.awardTitle)} (${escapeHtml(l.tier)}) — Verification Code: <a href="${SITE_URL}/verify/${escapeHtml(l.certificateCode)}">${escapeHtml(l.certificateCode)}</a></li>`
            )
            .join('')}</ul></section>`
        : '';

      const bodyHtml = `
        <article>
          <p><a href="${SITE_URL}/">Home</a> / <a href="${SITE_URL}/directory">Directory</a> / <a href="${SITE_URL}/country/${s.country_slug}">${escapeHtml(s.country)}</a> / <a href="${SITE_URL}/university/${s.university_slug}">${escapeHtml(s.university_name)}</a></p>
          <h1>${escapeHtml(s.full_name)} (${escapeHtml(s.highest_degree)})</h1>
          <p><strong>Institution:</strong> <a href="${SITE_URL}/university/${s.university_slug}">${escapeHtml(s.university_name)}</a>, ${escapeHtml(s.city)}, <a href="${SITE_URL}/country/${s.country_slug}">${escapeHtml(s.country)}</a></p>
          <p><strong>Discipline:</strong> <a href="${SITE_URL}/discipline/${s.discipline_slug}">${escapeHtml(s.discipline)}</a></p>
          ${s.research_focus ? `<p><strong>Research Focus:</strong> ${escapeHtml(s.research_focus)}</p>` : ''}
          <section>
            <h2>Verified Academic Metrics</h2>
            <ul>
              <li>Total Citations: ${s.citations_count.toLocaleString()}</li>
              <li>Total Publications: ${s.publications_count.toLocaleString()}</li>
              <li>Google Scholar h-index: ${s.google_h_index}</li>
              <li>Google Scholar i10-index: ${s.google_i10_index}</li>
              <li>Ph.D. Graduates Supervised: ${s.phd_count}</li>
              <li>M.Sc. Graduates Supervised: ${s.msc_count}</li>
            </ul>
          </section>
          ${laureateSectionHtml}
          ${s.bio ? `<section><h2>Academic Biography</h2><p>${escapeHtml(s.bio)}</p></section>` : ''}
          ${s.present_positions.length ? `<section><h2>Present Positions</h2><ul>${s.present_positions.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}</ul></section>` : ''}
          ${s.past_positions.length ? `<section><h2>Past Leadership Positions</h2><ul>${s.past_positions.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}</ul></section>` : ''}
        </article>`;

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=1800');
      return res.status(200).send(
        renderHtmlPage({
          title: `${s.full_name} — ${s.university_name} | ${SITE_NAME}`,
          description: bioSummary,
          canonicalUrl,
          ogType: 'profile',
          ogImage: s.avatar_url || DEFAULT_OG_IMAGE,
          jsonLd: [getOrganizationSchema(), personSchema, breadcrumbSchema],
          bodyHtml
        })
      );
    }

    // 2. Country Hub: /country/:slug
    if (cleanPath.startsWith('/country/')) {
      const cSlug = toCountrySlug(cleanPath.slice('/country/'.length).split('/')[0]);
      const { countryMap } = await buildHubCatalog();
      const entry = countryMap.get(cSlug);

      if (!entry) {
        return res.status(404).send(
          renderHtmlPage({
            title: `Country Registry Not Found | ${SITE_NAME}`,
            description: 'The requested national academic registry was not found.',
            canonicalUrl: `${SITE_URL}${cleanPath}`,
            noindex: true,
            bodyHtml: `<h1>Country Registry Not Found</h1><p>Explore all 54 countries in the <a href="${SITE_URL}/directory">Scholars Directory</a>.</p>`
          })
        );
      }

      const canonicalUrl = `${SITE_URL}/country/${entry.slug}`;
      const desc = entry.stats
        ? `Academic excellence registry for ${entry.name}: ${entry.stats.scholars} mapped scholars (${entry.stats.professors} professors, ${entry.stats.phds} PhDs), flagship university ${entry.stats.flagship}, and ${entry.stats.laureates} laureates.`
        : `Verified university professors and doctoral scholars in ${entry.name} on Pan-African Scholars.`;

      const breadcrumbSchema = getBreadcrumbSchema([
        { name: 'Home', url: `${SITE_URL}/` },
        { name: 'Scholars Directory', url: `${SITE_URL}/directory` },
        { name: entry.name, url: canonicalUrl }
      ]);

      const listSchema = {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: `Top Scholars in ${entry.name}`,
        numberOfItems: entry.scholars.length,
        itemListElement: entry.scholars.map((s, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: s.full_name,
          url: `${SITE_URL}/scholar/${s.slug}`
        }))
      };

      const statsHtml = entry.stats
        ? `<ul>
            <li>Mapped Faculty &amp; Scholars: ${escapeHtml(entry.stats.scholars)}</li>
            <li>Professors Mapped: ${escapeHtml(entry.stats.professors)}</li>
            <li>Doctoral Scholars (PhD/DSc): ${escapeHtml(entry.stats.phds)}</li>
            <li>Flagship Institution: ${escapeHtml(entry.stats.flagship)}</li>
            <li>Recognized Laureates: ${Number(entry.stats.laureates || 0)}</li>
          </ul>`
        : '';

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=1800');
      return res.status(200).send(
        renderHtmlPage({
          title: `Top Scholars & Universities in ${entry.name} | ${SITE_NAME}`,
          description: desc,
          canonicalUrl,
          jsonLd: [getOrganizationSchema(), getDatasetSchema(entry.scholars.length), breadcrumbSchema, listSchema],
          bodyHtml: `<h1>Academic Excellence in ${escapeHtml(entry.name)}</h1>
            <p>${escapeHtml(desc)}</p>
            ${statsHtml}
            <h2>Verified Faculty Profiles in ${escapeHtml(entry.name)} (${entry.scholars.length})</h2>
            ${renderScholarListHtml(entry.scholars)}`
        })
      );
    }

    // 3. University Hub: /university/:slug
    if (cleanPath.startsWith('/university/')) {
      const uSlug = toUniversitySlug(cleanPath.slice('/university/'.length).split('/')[0]);
      const { universityMap } = await buildHubCatalog();
      const entry = universityMap.get(uSlug);

      if (!entry) {
        return res.status(404).send(
          renderHtmlPage({
            title: `University Profile Not Found | ${SITE_NAME}`,
            description: 'The requested institution profile was not found.',
            canonicalUrl: `${SITE_URL}${cleanPath}`,
            noindex: true,
            bodyHtml: `<h1>University Not Found</h1><p>Explore the <a href="${SITE_URL}/directory">Scholars Directory</a>.</p>`
          })
        );
      }

      const canonicalUrl = `${SITE_URL}/university/${entry.slug}`;
      const desc = entry.benchmark
        ? `${entry.name} (${entry.country}) holds Rank #${entry.benchmark.rank} on the Pan-African Impact Index (Score ${entry.benchmark.impactScore}) with ${entry.benchmark.laureatesCount} laureates and ${entry.benchmark.citationsEvaluated} evaluated citations.`
        : `Verified professors, citations, h-index scores, and doctoral scholars at ${entry.name}, ${entry.country}.`;

      const uniSchema = {
        '@context': 'https://schema.org',
        '@type': 'CollegeOrUniversity',
        name: entry.name,
        url: canonicalUrl,
        address: {
          '@type': 'PostalAddress',
          addressCountry: entry.country
        }
      };

      const breadcrumbSchema = getBreadcrumbSchema([
        { name: 'Home', url: `${SITE_URL}/` },
        { name: 'Scholars Directory', url: `${SITE_URL}/directory` },
        { name: entry.country, url: `${SITE_URL}/country/${entry.countrySlug}` },
        { name: entry.name, url: canonicalUrl }
      ]);

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=1800');
      return res.status(200).send(
        renderHtmlPage({
          title: `${entry.name} (${entry.country}) — Scholars & Research Impact | ${SITE_NAME}`,
          description: desc,
          canonicalUrl,
          jsonLd: [getOrganizationSchema(), uniSchema, breadcrumbSchema],
          bodyHtml: `<h1>${escapeHtml(entry.name)}</h1>
            <p><strong>Country:</strong> <a href="${SITE_URL}/country/${entry.countrySlug}">${escapeHtml(entry.country)}</a></p>
            <p>${escapeHtml(desc)}</p>
            <h2>Registered Faculty Profiles (${entry.scholars.length})</h2>
            ${renderScholarListHtml(entry.scholars)}`
        })
      );
    }

    // 4. Discipline Hub: /discipline/:slug
    if (cleanPath.startsWith('/discipline/')) {
      const dSlug = toDisciplineSlug(cleanPath.slice('/discipline/'.length).split('/')[0]);
      const { disciplineMap } = await buildHubCatalog();
      const entry = disciplineMap.get(dSlug);

      if (!entry) {
        return res.status(404).send(
          renderHtmlPage({
            title: `Research Discipline Not Found | ${SITE_NAME}`,
            description: 'The requested discipline index was not found.',
            canonicalUrl: `${SITE_URL}${cleanPath}`,
            noindex: true,
            bodyHtml: `<h1>Discipline Not Found</h1><p>Explore the <a href="${SITE_URL}/directory">Scholars Directory</a>.</p>`
          })
        );
      }

      const canonicalUrl = `${SITE_URL}/discipline/${entry.slug}`;
      const desc = `Verified African professors and Ph.D. researchers in ${entry.name}: ${entry.scholars.length} scholars across ${entry.countries.size} countries with ${entry.totalCitations.toLocaleString()} combined citations.`;

      const breadcrumbSchema = getBreadcrumbSchema([
        { name: 'Home', url: `${SITE_URL}/` },
        { name: 'Scholars Directory', url: `${SITE_URL}/directory` },
        { name: entry.name, url: canonicalUrl }
      ]);

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=1800');
      return res.status(200).send(
        renderHtmlPage({
          title: `${entry.name} Scholars Across Africa | ${SITE_NAME}`,
          description: desc,
          canonicalUrl,
          jsonLd: [getOrganizationSchema(), breadcrumbSchema],
          bodyHtml: `<h1>${escapeHtml(entry.name)} — Pan-African Research Hub</h1>
            <p>${escapeHtml(desc)}</p>
            <h2>Leading Researchers in ${escapeHtml(entry.name)}</h2>
            ${renderScholarListHtml(entry.scholars)}`
        })
      );
    }

    // 5. Methodology & Editorial Verification Page: /methodology
    if (cleanPath === '/methodology') {
      const canonicalUrl = `${SITE_URL}/methodology`;
      const scholarCount = await ScholarProfile.count();
      const faqSchema = {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: METHODOLOGY_FAQS.map((f) => ({
          '@type': 'Question',
          name: f.question,
          acceptedAnswer: { '@type': 'Answer', text: f.answer }
        }))
      };
      const breadcrumbSchema = getBreadcrumbSchema([
        { name: 'Home', url: `${SITE_URL}/` },
        { name: 'Verification & Ranking Methodology', url: canonicalUrl }
      ]);

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=1800');
      return res.status(200).send(
        renderHtmlPage({
          title: `Verification & Academic Impact Methodology | ${SITE_NAME}`,
          description:
            'How Pan-African Scholars verifies faculty identities, Google Scholar citations, h-index metrics, DOI/ORCID records, peer referee endorsements, and 2027 award tiers.',
          canonicalUrl,
          jsonLd: [getOrganizationSchema(), getDatasetSchema(scholarCount), faqSchema, breadcrumbSchema],
          bodyHtml: `<h1>Verification &amp; Academic Impact Methodology</h1>
            <p>Pan-African Scholars applies a transparent multi-layer verification framework across all 54 African nations.</p>
            <ol>
              <li><strong>Institutional Faculty Verification:</strong> Terminal degrees (Ph.D., D.Sc.), academic titles, institutional affiliations, and official academic emails are validated at onboarding.</li>
              <li><strong>Bibliometric Indicators:</strong> Profiles capture verified total citations, peer-reviewed publications, Google Scholar h-index, Google Scholar i10-index, and Ph.D./M.Sc. supervision tallies.</li>
              <li><strong>DOI &amp; ORCID Metadata Grounding:</strong> Submissions integrate Crossref DOI and ORCID publication metadata validation alongside Q1/Q2 journal quartile benchmarks.</li>
              <li><strong>Independent Referee Endorsement &amp; Council Review:</strong> Every award dossier undergoes confidential peer referee review and Continental Academic Council scoring.</li>
              <li><strong>Award Fund Governance:</strong> Monetary honoraria ($2,500–$30,000 USD) allocate 70% directly to the honored laureate and 30% to scholarly research activities.</li>
            </ol>
            <section><h2>Methodology FAQ</h2>${METHODOLOGY_FAQS.map((f) => `<h3>${escapeHtml(f.question)}</h3><p>${escapeHtml(f.answer)}</p>`).join('')}</section>`
        })
      );
    }

    // 6. Awards Page: /awards
    if (cleanPath === '/awards') {
      const awards = await Award.findAll({
        where: { is_active: true },
        order: [['category', 'ASC'], ['id', 'ASC']]
      });

      const faqSchema = {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: AWARD_FAQS.map((f) => ({
          '@type': 'Question',
          name: f.question,
          acceptedAnswer: { '@type': 'Answer', text: f.answer }
        }))
      };

      const awardCardsHtml = awards
        .map((a) => {
          const val = parseObjectField(a.award_value);
          const rules = parseArrayField(a.evaluation_index);
          return `<section>
            <h2>${escapeHtml(a.title)} (${escapeHtml(a.category)} — ${escapeHtml(a.tier)})</h2>
            <p>${escapeHtml(a.description || '')}</p>
            <p><strong>Prize Honorarium:</strong> ${escapeHtml(val.prize_amount || '')}</p>
            ${rules.length ? `<ul>${rules.map((r) => `<li>${escapeHtml(r.rule)} (${escapeHtml(r.benchmark || '')})</li>`).join('')}</ul>` : ''}
          </section>`;
        })
        .join('\n');

      const faqHtml = AWARD_FAQS.map(
        (f) => `<div><h3>${escapeHtml(f.question)}</h3><p>${escapeHtml(f.answer)}</p></div>`
      ).join('\n');

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=1800');
      return res.status(200).send(
        renderHtmlPage({
          title: `2027 Pan-African Academic Awards & Criteria | ${SITE_NAME}`,
          description:
            'Explore the 2027 Pan-African Scholars Professorial and Doctoral award tiers ($2,500–$30,000), peer-reviewed benchmark criteria, and general award conditions.',
          canonicalUrl: `${SITE_URL}/awards`,
          jsonLd: [
            getOrganizationSchema(),
            faqSchema,
            getBreadcrumbSchema([
              { name: 'Home', url: `${SITE_URL}/` },
              { name: '2027 Academic Awards', url: `${SITE_URL}/awards` }
            ])
          ],
          bodyHtml: `<h1>Pan-African Academic Awards (2027 Cycle)</h1>${awardCardsHtml}<section><h2>Frequently Asked Questions</h2>${faqHtml}</section>`
        })
      );
    }

    // 7. Directory Page: /directory
    if (cleanPath === '/directory') {
      const { scholars, countryMap, universityMap, disciplineMap } = await buildHubCatalog();

      const listSchema = {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: 'Pan-African Scholars Faculty Directory',
        numberOfItems: scholars.length,
        itemListElement: scholars.slice(0, 50).map((s, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: s.full_name,
          url: `${SITE_URL}/scholar/${s.slug}`
        }))
      };

      const activeCountriesLinks = [...countryMap.values()]
        .filter((c) => c.scholars.length > 0)
        .map((c) => `<a href="${SITE_URL}/country/${c.slug}">${escapeHtml(c.name)} (${c.scholars.length})</a>`)
        .join(' | ');

      const topUniLinks = [...universityMap.values()]
        .filter((u) => u.benchmark || u.scholars.length > 0)
        .slice(0, 12)
        .map((u) => `<a href="${SITE_URL}/university/${u.slug}">${escapeHtml(u.name)}</a>`)
        .join(' | ');

      const disciplineLinks = [...disciplineMap.values()]
        .map((d) => `<a href="${SITE_URL}/discipline/${d.slug}">${escapeHtml(d.name)}</a>`)
        .join(' | ');

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=1800');
      return res.status(200).send(
        renderHtmlPage({
          title: `African Scholars & Professors Directory | ${SITE_NAME}`,
          description:
            'Browse verified university professors and doctoral (Ph.D. / D.Sc.) scholars across 54 African countries by citations, h-index, discipline, and institution.',
          canonicalUrl: `${SITE_URL}/directory`,
          jsonLd: [
            getOrganizationSchema(),
            getDatasetSchema(scholars.length),
            listSchema,
            getBreadcrumbSchema([
              { name: 'Home', url: `${SITE_URL}/` },
              { name: 'Scholars Directory', url: `${SITE_URL}/directory` }
            ])
          ],
          bodyHtml: `<h1>Pan-African Scholars Directory</h1>
            <p>Verified faculty and doctoral researchers across 54 African countries.</p>
            ${activeCountriesLinks ? `<section><h2>Browse by Country</h2><p>${activeCountriesLinks}</p></section>` : ''}
            ${topUniLinks ? `<section><h2>Featured Institutions</h2><p>${topUniLinks}</p></section>` : ''}
            ${disciplineLinks ? `<section><h2>Research Disciplines</h2><p>${disciplineLinks}</p></section>` : ''}
            <section><h2>Top Ranked Faculty Profiles</h2>${renderScholarListHtml(scholars.slice(0, 50))}</section>`
        })
      );
    }

    // 8. Certificate Verification: /verify or /verify/:code
    if (cleanPath === '/verify' || cleanPath.startsWith('/verify/')) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=1800');
      return res.status(200).send(
        renderHtmlPage({
          title: `Laureate & Certificate Verification Registry | ${SITE_NAME}`,
          description:
            'Verify the authenticity of Pan-African Scholars honors, laureate awards, and institutional peer-review citations issued by the Continental Academic Council.',
          canonicalUrl: `${SITE_URL}${cleanPath}`,
          jsonLd: [
            getOrganizationSchema(),
            getBreadcrumbSchema([
              { name: 'Home', url: `${SITE_URL}/` },
              { name: 'Certificate Verification', url: `${SITE_URL}/verify` }
            ])
          ],
          bodyHtml:
            '<h1>Academic Laureate &amp; Credential Verification</h1><p>Verify the authenticity of Pan-African Scholars honors and laureate credentials issued by the Continental Academic Council.</p>'
        })
      );
    }

    // 9. Terms / Privacy
    if (cleanPath === '/terms' || cleanPath === '/privacy') {
      const isTerms = cleanPath === '/terms';
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.status(200).send(
        renderHtmlPage({
          title: `${isTerms ? 'Terms & Conditions' : 'Privacy Policy'} | ${SITE_NAME}`,
          description: isTerms
            ? 'Binding terms and conditions governing Pan-African Scholars advertisements, sponsorships, partnerships, and academic awards.'
            : 'Privacy policy explaining how Pan-African Scholars and Bluespectrum Innovative Limited collect and protect personal data.',
          canonicalUrl: `${SITE_URL}${cleanPath}`,
          jsonLd: [getOrganizationSchema()],
          bodyHtml: `<h1>${isTerms ? 'Terms &amp; Conditions' : 'Privacy Policy'}</h1><p>Official governance and data protection documentation for Pan-African Scholars.</p>`
        })
      );
    }

    // 9b. Contact & Support Page
    if (cleanPath === '/contact') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.status(200).send(
        renderHtmlPage({
          title: `Contact & Support | ${SITE_NAME}`,
          description: 'Contact Pan-African Scholars editorial, scholar profile verification, award nomination support, and partnerships at support@panafricanscholars.com.',
          canonicalUrl: `${SITE_URL}/contact`,
          jsonLd: [
            getOrganizationSchema(),
            {
              '@context': 'https://schema.org',
              '@type': 'ContactPage',
              name: `Contact & Support | ${SITE_NAME}`,
              url: `${SITE_URL}/contact`,
              mainEntity: {
                '@type': 'ContactPoint',
                email: 'support@panafricanscholars.com',
                contactType: 'customer support',
                availableLanguage: ['English', 'French', 'Arabic']
              }
            }
          ],
          bodyHtml: `<h1>Contact &amp; Support</h1><p>Reach the Pan-African Scholars editorial, scholar profile verification, award nomination, and partnerships team directly via our web form or by emailing <a href="mailto:support@panafricanscholars.com">support@panafricanscholars.com</a>.</p>`
        })
      );
    }

    // 10. Private App Routes -> explicit noindex
    if (['/dashboard', '/register_scholar', '/apply_award', '/reset-password'].includes(cleanPath) || cleanPath.startsWith('/endorse')) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.status(200).send(
        renderHtmlPage({
          title: `${SITE_NAME} Portal`,
          description: 'Pan-African Scholars member portal.',
          canonicalUrl: `${SITE_URL}${cleanPath}`,
          noindex: true,
          bodyHtml: '<h1>Pan-African Scholars Member Portal</h1>'
        })
      );
    }

    // 11. Exact Home Page: /
    if (cleanPath === '/') {
      const { scholars, universityMap, countryMap } = await buildHubCatalog();

      const homeLinksHtml = scholars
        .slice(0, 6)
        .map(
          (s) =>
            `<li><a href="${SITE_URL}/scholar/${s.slug}">${escapeHtml(s.full_name)}</a> — <a href="${SITE_URL}/university/${s.university_slug}">${escapeHtml(s.university_name)}</a> (<a href="${SITE_URL}/country/${s.country_slug}">${escapeHtml(s.country)}</a>)</li>`
        )
        .join('\n');

      const topUnisHtml = [...universityMap.values()]
        .filter((u) => u.benchmark)
        .slice(0, 5)
        .map((u) => `<li><a href="${SITE_URL}/university/${u.slug}">#${u.benchmark.rank} ${escapeHtml(u.name)}</a> (${escapeHtml(u.country)})</li>`)
        .join('\n');

      const featuredCountriesHtml = [...countryMap.values()]
        .filter((c) => c.scholars.length > 0 || ['Nigeria', 'South Africa', 'Kenya', 'Egypt', 'Ghana'].includes(c.name))
        .slice(0, 8)
        .map((c) => `<a href="${SITE_URL}/country/${c.slug}">${escapeHtml(c.name)}</a>`)
        .join(' | ');

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=1800');
      return res.status(200).send(
        renderHtmlPage({
          title: 'Pan-African Scholars — Celebrating Academic Excellence in Africa',
          description:
            'Pan-African Scholars tracks, celebrates, and awards outstanding academic excellence, citations, and research milestones across 54 African countries.',
          canonicalUrl: `${SITE_URL}/`,
          jsonLd: [getOrganizationSchema(), getWebsiteSchema(), getDatasetSchema(scholars.length)],
          bodyHtml: `
            <h1>Honouring Pioneering Scholars Across Africa</h1>
            <p>The premier continental registry tracking university professors, doctoral scholars (Ph.D. / D.Sc.), research citations, and academic awards across 54 African countries.</p>
            <section>
              <h2>2027 Academic Excellence Awards</h2>
              <p>National, Continental, and Global honours for Professorial ($5,000–$30,000) and Doctoral ($2,500–$15,000) scholars.</p>
              <p><a href="${SITE_URL}/awards">View 2027 Award Criteria &amp; FAQ</a> | <a href="${SITE_URL}/methodology">Read Verification Methodology</a></p>
            </section>
            <section>
              <h2>Top Ranked African Faculty</h2>
              <ul>${homeLinksHtml}</ul>
              <p><a href="${SITE_URL}/directory">Explore Full Scholars Directory</a></p>
            </section>
            <section>
              <h2>Top African Universities Impact Index</h2>
              <ul>${topUnisHtml}</ul>
            </section>
            <section>
              <h2>National Scholar Hubs</h2>
              <p>${featuredCountriesHtml}</p>
            </section>`
        })
      );
    }

    // 12. Real HTTP 404 for unknown routes (prevents soft-404 duplicate home pages)
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(404).send(
      renderHtmlPage({
        title: `Page Not Found (404) | ${SITE_NAME}`,
        description: 'The requested page could not be found on Pan-African Scholars.',
        canonicalUrl: `${SITE_URL}${cleanPath}`,
        noindex: true,
        bodyHtml: `<h1>404 — Page Not Found</h1><p>The page you requested does not exist. Return to the <a href="${SITE_URL}/">Pan-African Scholars Home Page</a> or explore the <a href="${SITE_URL}/directory">Scholars Directory</a>.</p>`
      })
    );
  } catch (error) {
    console.error('Crawler render error:', error);
    return res.status(500).send('Crawler render error');
  }
};
