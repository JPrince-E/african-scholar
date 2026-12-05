const { ScholarProfile, Award, User } = require('../models');
const { toScholarSlug, parseScholarIdFromParam } = require('../utils/slug');

const RAW_SITE_URL = (process.env.CANONICAL_SITE_URL || process.env.USER_CLIENT_URL || 'https://www.panafricanscholars.com').replace(/\/+$/, '');
const SITE_URL = RAW_SITE_URL === 'https://panafricanscholars.com'
  ? 'https://www.panafricanscholars.com'
  : RAW_SITE_URL;
const SITE_NAME = 'Pan-African Scholars';
const DEFAULT_OG_IMAGE = `${SITE_URL}/og-cover.jpg`;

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

const renderHtmlPage = ({
  title,
  description,
  canonicalUrl,
  ogType = 'website',
  noindex = false,
  jsonLd = [],
  bodyHtml = ''
}) => {
  const safeTitle = escapeHtml(title);
  const safeDesc = escapeHtml(description);
  const safeCanonical = escapeHtml(canonicalUrl);
  const safeImage = escapeHtml(DEFAULT_OG_IMAGE);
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
  <meta name="twitter:card" content="summary_large_image" />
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
      <a href="${SITE_URL}/verify">Verify Certificate</a> |
      <a href="${SITE_URL}/terms">Terms &amp; Conditions</a> |
      <a href="${SITE_URL}/privacy">Privacy Policy</a>
    </nav>
  </header>
  <main>
    ${bodyHtml}
  </main>
  <footer>
    <p>&copy; 2027 Pan-African Scholars Platform. Operated by Bluespectrum Innovative Limited.</p>
  </footer>
</body>
</html>`;
};

const getOrganizationSchema = () => ({
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'Pan-African Scholars',
  url: SITE_URL,
  logo: `${SITE_URL}/pwa-icon.svg`,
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
  name: 'Pan-African Scholars',
  url: SITE_URL,
  potentialAction: {
    '@type': 'SearchAction',
    target: `${SITE_URL}/directory?search={search_term_string}`,
    'query-input': 'required name=search_term_string'
  }
});

exports.getSitemapXml = async (req, res) => {
  try {
    const scholars = await ScholarProfile.findAll({
      attributes: ['id', 'title', 'first_name', 'surname', 'updatedAt'],
      order: [['citations_count', 'DESC']],
      limit: 5000
    });

    const today = new Date().toISOString().split('T')[0];

    const staticRoutes = [
      { loc: `${SITE_URL}/`, changefreq: 'daily', priority: '1.0', lastmod: today },
      { loc: `${SITE_URL}/directory`, changefreq: 'daily', priority: '0.9', lastmod: today },
      { loc: `${SITE_URL}/awards`, changefreq: 'weekly', priority: '0.9', lastmod: today },
      { loc: `${SITE_URL}/verify`, changefreq: 'weekly', priority: '0.7', lastmod: today },
      { loc: `${SITE_URL}/terms`, changefreq: 'monthly', priority: '0.4', lastmod: today },
      { loc: `${SITE_URL}/privacy`, changefreq: 'monthly', priority: '0.4', lastmod: today },
      { loc: `${SITE_URL}/llms.txt`, changefreq: 'weekly', priority: '0.6', lastmod: today }
    ];

    const scholarRoutes = scholars.map((s) => {
      const slug = toScholarSlug(s);
      const lastmod = s.updatedAt ? new Date(s.updatedAt).toISOString().split('T')[0] : today;
      return {
        loc: `${SITE_URL}/scholar/${slug}`,
        changefreq: 'weekly',
        priority: '0.8',
        lastmod
      };
    });

    const allUrls = [...staticRoutes, ...scholarRoutes]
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

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=1800');
    return res.status(200).send(xml);
  } catch (error) {
    console.error('Sitemap generation error:', error);
    return res.status(500).send('Error generating sitemap');
  }
};

exports.getLlmsTxt = async (req, res) => {
  try {
    const [scholarCount, topScholars, activeAwards] = await Promise.all([
      ScholarProfile.count(),
      ScholarProfile.findAll({
        attributes: ['id', 'title', 'highest_degree', 'first_name', 'surname', 'university_name', 'country', 'discipline', 'citations_count', 'google_h_index'],
        order: [['citations_count', 'DESC']],
        limit: 15
      }),
      Award.findAll({
        where: { is_active: true },
        order: [['category', 'ASC'], ['id', 'ASC']]
      })
    ]);

    const awardLines = activeAwards.length
      ? activeAwards.map((a) => {
          const val = parseObjectField(a.award_value);
          return `- **${a.title}** (${a.category} / ${a.tier}): ${val.prize_amount || 'Honorarium'}. ${a.description || ''}`;
        })
      : [
          '- **National Professorial Scholar of the Year** (PROFESSORIAL / NATIONAL): $5,000 USD',
          '- **Continental Professorial Scholar of the Year (Africa)** (PROFESSORIAL / CONTINENTAL): $15,000 USD',
          '- **Global Professorial Scholar of the Year** (PROFESSORIAL / GLOBAL): $30,000 USD',
          '- **National Doctoral Scholar of the Year** (DOCTORAL / NATIONAL): $2,500 USD',
          '- **African Doctoral Scholar of the Year** (DOCTORAL / CONTINENTAL): $7,500 USD',
          '- **Global Doctoral Scholar of the Year** (DOCTORAL / GLOBAL): $15,000 USD'
        ];

    const scholarLines = topScholars.map((s) => {
      const slug = toScholarSlug(s);
      return `- [${s.title} ${s.first_name} ${s.surname} (${s.highest_degree})](${SITE_URL}/scholar/${slug}) — ${s.university_name}, ${s.country} | Discipline: ${s.discipline} | Citations: ${s.citations_count || 0} | h-index: ${s.google_h_index || 0}`;
    });

    const faqLines = AWARD_FAQS.map((f) => `### ${f.question}\n${f.answer}`).join('\n\n');

    const md = `# Pan-African Scholars

> Pan-African Scholars (${SITE_URL}) is a continental academic excellence registry and awards platform tracking university professors and doctoral scholars (Ph.D. / D.Sc.), research citations, h-index metrics, and peer-reviewed academic honors across 54 African countries. Operated by Bluespectrum Innovative Limited.

## Core Public Pages
- [Home & Registry Overview](${SITE_URL}/): Search scholars, view the 54-country academic footprint, and browse the Top 10 African University Impact Index.
- [Scholars Directory](${SITE_URL}/directory): Search and filter ${scholarCount} registered faculty profiles by country, university, academic category, and citation tier.
- [2027 Academic Awards & Criteria](${SITE_URL}/awards): Official Professorial and Doctoral award tiers, monetary honoraria, benchmark rules, and general award conditions.
- [Laureate & Certificate Verification](${SITE_URL}/verify): Public registry to verify the authenticity of Pan-African Scholars laureate certificates using their verification code.
- [Terms & Conditions](${SITE_URL}/terms): Sponsorship, partnership, advertising, and award terms.
- [Privacy Policy](${SITE_URL}/privacy): Data protection policy managed by Bluespectrum Innovative Limited.

## 2027 Academic Award Tiers
${awardLines.join('\n')}

## Frequently Asked Questions
${faqLines}

## Featured Verified Scholar Profiles
${scholarLines.length ? scholarLines.join('\n') : 'No scholar profiles published yet.'}
`;

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=1800');
    return res.status(200).send(md);
  } catch (error) {
    console.error('llms.txt generation error:', error);
    return res.status(500).send('Error generating llms.txt');
  }
};

exports.renderForCrawler = async (req, res) => {
  try {
    const rawPath = typeof req.query.path === 'string' ? req.query.path : '/';
    const cleanPath = ('/' + rawPath.replace(/^\/+/, '')).replace(/\/+$/, '') || '/';

    // 1. Individual Scholar Profile: /scholar/:slug
    if (cleanPath.startsWith('/scholar/')) {
      const slugParam = cleanPath.slice('/scholar/'.length).split('/')[0];
      const scholarId = parseScholarIdFromParam(slugParam);

      if (!scholarId) {
        return res.status(404).send(
          renderHtmlPage({
            title: `Scholar Not Found | ${SITE_NAME}`,
            description: 'The requested scholar profile could not be found in the Pan-African Scholars Registry.',
            canonicalUrl: `${SITE_URL}${cleanPath}`,
            noindex: true,
            bodyHtml: '<h1>Scholar Profile Not Found</h1><p>This scholar record does not exist.</p>'
          })
        );
      }

      const scholar = await ScholarProfile.findByPk(scholarId, {
        include: [{ model: User, as: 'user', attributes: ['id', 'avatar_url', 'is_verified'] }]
      });

      if (!scholar) {
        return res.status(404).send(
          renderHtmlPage({
            title: `Scholar Not Found | ${SITE_NAME}`,
            description: 'The requested scholar profile could not be found in the Pan-African Scholars Registry.',
            canonicalUrl: `${SITE_URL}${cleanPath}`,
            noindex: true,
            bodyHtml: '<h1>Scholar Profile Not Found</h1><p>This scholar record does not exist.</p>'
          })
        );
      }

      const fullName = `${scholar.title} ${scholar.first_name} ${scholar.surname}`;
      const canonicalSlug = toScholarSlug(scholar);
      const canonicalUrl = `${SITE_URL}/scholar/${canonicalSlug}`;
      const bioSummary = scholar.bio
        ? scholar.bio.slice(0, 155).trim()
        : `${fullName} (${scholar.highest_degree}) in ${scholar.discipline} at ${scholar.university_name}, ${scholar.country}. Citations: ${scholar.citations_count || 0}, h-index: ${scholar.google_h_index || 0}.`;

      const presentPositions = parseArrayField(scholar.present_positions);
      const pastPositions = parseArrayField(scholar.past_positions);

      const personSchema = {
        '@context': 'https://schema.org',
        '@type': 'Person',
        name: fullName,
        honorificPrefix: scholar.title,
        jobTitle: presentPositions[0] || `${scholar.title} (${scholar.highest_degree})`,
        description: scholar.bio || bioSummary,
        url: canonicalUrl,
        nationality: scholar.nationality || scholar.country,
        affiliation: {
          '@type': 'CollegeOrUniversity',
          name: scholar.university_name,
          address: {
            '@type': 'PostalAddress',
            addressLocality: scholar.city,
            addressCountry: scholar.country
          }
        },
        knowsAbout: [scholar.discipline, scholar.research_focus].filter(Boolean)
      };

      const bodyHtml = `
        <article>
          <h1>${escapeHtml(fullName)} (${escapeHtml(scholar.highest_degree)})</h1>
          <p><strong>Institution:</strong> ${escapeHtml(scholar.university_name)}, ${escapeHtml(scholar.city)}, ${escapeHtml(scholar.country)}</p>
          <p><strong>Discipline:</strong> ${escapeHtml(scholar.discipline)}</p>
          ${scholar.research_focus ? `<p><strong>Research Focus:</strong> ${escapeHtml(scholar.research_focus)}</p>` : ''}
          <section>
            <h2>Verified Academic Metrics</h2>
            <ul>
              <li>Total Citations: ${Number(scholar.citations_count || 0).toLocaleString()}</li>
              <li>Total Publications: ${Number(scholar.publications_count || 0).toLocaleString()}</li>
              <li>Google Scholar h-index: ${Number(scholar.google_h_index || 0)}</li>
              <li>Google Scholar i10-index: ${Number(scholar.google_i10_index || 0)}</li>
              <li>Ph.D. Graduates Supervised: ${Number(scholar.phd_count || 0)}</li>
              <li>M.Sc. Graduates Supervised: ${Number(scholar.msc_count || 0)}</li>
            </ul>
          </section>
          ${scholar.bio ? `<section><h2>Academic Biography</h2><p>${escapeHtml(scholar.bio)}</p></section>` : ''}
          ${presentPositions.length ? `<section><h2>Present Positions</h2><ul>${presentPositions.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}</ul></section>` : ''}
          ${pastPositions.length ? `<section><h2>Past Leadership Positions</h2><ul>${pastPositions.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}</ul></section>` : ''}
        </article>`;

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=1800');
      return res.status(200).send(
        renderHtmlPage({
          title: `${fullName} — ${scholar.university_name} | ${SITE_NAME}`,
          description: bioSummary,
          canonicalUrl,
          ogType: 'profile',
          jsonLd: [getOrganizationSchema(), personSchema],
          bodyHtml
        })
      );
    }

    // 2. Awards Page: /awards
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
          acceptedAnswer: {
            '@type': 'Answer',
            text: f.answer
          }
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
          jsonLd: [getOrganizationSchema(), faqSchema],
          bodyHtml: `<h1>Pan-African Academic Awards (2027 Cycle)</h1>${awardCardsHtml}<section><h2>Frequently Asked Questions</h2>${faqHtml}</section>`
        })
      );
    }

    // 3. Directory Page: /directory
    if (cleanPath === '/directory') {
      const scholars = await ScholarProfile.findAll({
        attributes: ['id', 'title', 'highest_degree', 'first_name', 'surname', 'university_name', 'country', 'discipline', 'citations_count', 'google_h_index'],
        order: [['citations_count', 'DESC']],
        limit: 50
      });

      const listSchema = {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: 'Pan-African Scholars Faculty Directory',
        numberOfItems: scholars.length,
        itemListElement: scholars.map((s, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: `${s.title} ${s.first_name} ${s.surname}`,
          url: `${SITE_URL}/scholar/${toScholarSlug(s)}`
        }))
      };

      const scholarsListHtml = scholars
        .map((s) => {
          const slug = toScholarSlug(s);
          return `<li><a href="${SITE_URL}/scholar/${slug}">${escapeHtml(`${s.title} ${s.first_name} ${s.surname}`)} (${escapeHtml(s.highest_degree)})</a> — ${escapeHtml(s.university_name)}, ${escapeHtml(s.country)} (${escapeHtml(s.discipline)}, ${Number(s.citations_count || 0).toLocaleString()} citations, h-index ${Number(s.google_h_index || 0)})</li>`;
        })
        .join('\n');

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=1800');
      return res.status(200).send(
        renderHtmlPage({
          title: `African Scholars & Professors Directory | ${SITE_NAME}`,
          description:
            'Browse verified university professors and doctoral (Ph.D. / D.Sc.) scholars across 54 African countries by citations, h-index, discipline, and institution.',
          canonicalUrl: `${SITE_URL}/directory`,
          jsonLd: [getOrganizationSchema(), listSchema],
          bodyHtml: `<h1>Pan-African Scholars Directory</h1><p>Verified faculty and doctoral researchers across 54 African countries.</p><ul>${scholarsListHtml}</ul>`
        })
      );
    }

    // 4. Certificate Verification: /verify or /verify/:code
    if (cleanPath === '/verify' || cleanPath.startsWith('/verify/')) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=1800');
      return res.status(200).send(
        renderHtmlPage({
          title: `Laureate & Certificate Verification Registry | ${SITE_NAME}`,
          description:
            'Verify the authenticity of Pan-African Scholars honors, laureate awards, and institutional peer-review citations issued by the Continental Academic Council.',
          canonicalUrl: `${SITE_URL}${cleanPath}`,
          jsonLd: [getOrganizationSchema()],
          bodyHtml:
            '<h1>Academic Laureate &amp; Credential Verification</h1><p>Verify the authenticity of Pan-African Scholars honors and laureate credentials issued by the Continental Academic Council.</p>'
        })
      );
    }

    // 5. Terms / Privacy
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

    // 6. Private App Routes -> noindex
    if (['/dashboard', '/register_scholar', '/apply_award'].includes(cleanPath) || cleanPath.startsWith('/endorse')) {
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

    // 7. Default / Home Page: /
    const topScholars = await ScholarProfile.findAll({
      attributes: ['id', 'title', 'highest_degree', 'first_name', 'surname', 'university_name', 'country', 'citations_count', 'google_h_index'],
      order: [['citations_count', 'DESC']],
      limit: 6
    });

    const homeLinksHtml = topScholars
      .map((s) => {
        const slug = toScholarSlug(s);
        return `<li><a href="${SITE_URL}/scholar/${slug}">${escapeHtml(`${s.title} ${s.first_name} ${s.surname}`)}</a> — ${escapeHtml(s.university_name)} (${escapeHtml(s.country)})</li>`;
      })
      .join('\n');

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=1800');
    return res.status(200).send(
      renderHtmlPage({
        title: 'Pan-African Scholars — Celebrating Academic Excellence in Africa',
        description:
          'Pan-African Scholars tracks, celebrates, and awards outstanding academic excellence, citations, and research milestones across 54 African countries.',
        canonicalUrl: `${SITE_URL}/`,
        jsonLd: [getOrganizationSchema(), getWebsiteSchema()],
        bodyHtml: `
          <h1>Honouring Pioneering Scholars Across Africa</h1>
          <p>The premier continental registry tracking university professors, doctoral scholars (Ph.D. / D.Sc.), research citations, and academic awards across 54 African countries.</p>
          <section>
            <h2>2027 Academic Excellence Awards</h2>
            <p>National, Continental, and Global honours for Professorial ($5,000–$30,000) and Doctoral ($2,500–$15,000) scholars.</p>
            <p><a href="${SITE_URL}/awards">View 2027 Award Criteria &amp; FAQ</a></p>
          </section>
          <section>
            <h2>Top Ranked African Faculty</h2>
            <ul>${homeLinksHtml}</ul>
            <p><a href="${SITE_URL}/directory">Explore Full Scholars Directory</a></p>
          </section>`
      })
    );
  } catch (error) {
    console.error('Crawler render error:', error);
    return res.status(500).send('Internal Server Error');
  }
};
