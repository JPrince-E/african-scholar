const { ScholarProfile, User, AwardApplication, Award, sequelize } = require('../models');
const { Op } = require('sequelize');
const { normalizePhone } = require('../utils/identityGuard');
const {
  toScholarSlug,
  toCountrySlug,
  toUniversitySlug,
  toDisciplineSlug,
  parseScholarIdFromParam
} = require('../utils/slug');
const { submitIndexNow } = require('../utils/indexNow');
const { clearSeoCache } = require('./seoController');
const {
  getSafeUserAvatarAttr,
  resolveAvatarUrl,
  sendStoredAvatarResponse
} = require('../utils/avatar');

const formatProfile = (profile) => {
  if (!profile) return null;
  const p = profile.toJSON ? profile.toJSON() : { ...profile };
  if (p.user && typeof p.user.avatar_url === 'string') {
    p.user = {
      ...p.user,
      avatar_url: resolveAvatarUrl(p.user.avatar_url, {
        profileId: p.id,
        userId: p.user.id || p.user_id
      })
    };
  }
  if (typeof p.past_positions === 'string') {
    try { p.past_positions = JSON.parse(p.past_positions); } catch (_) { p.past_positions = []; }
  }
  if (typeof p.present_positions === 'string') {
    try { p.present_positions = JSON.parse(p.present_positions); } catch (_) { p.present_positions = []; }
  }
  if (typeof p.community_impact_activities === 'string') {
    try { p.community_impact_activities = JSON.parse(p.community_impact_activities); } catch (_) { p.community_impact_activities = []; }
  }

  // 1-Year Free Trial Tracking (Starts at registration, never resets on profile update)
  const startDate = p.trial_started_at ? new Date(p.trial_started_at) : (p.created_at ? new Date(p.created_at) : new Date());
  const expiryDate = p.trial_expires_at ? new Date(p.trial_expires_at) : new Date(startDate.getTime() + 365 * 24 * 60 * 60 * 1000);
  const now = new Date();

  const totalDurationMs = Math.max(1, expiryDate.getTime() - startDate.getTime());
  const elapsedMs = Math.max(0, now.getTime() - startDate.getTime());
  const remainingMs = Math.max(0, expiryDate.getTime() - now.getTime());

  const daysRemaining = Math.max(0, Math.ceil(remainingMs / (1000 * 60 * 60 * 24)));
  const isTrialActive = remainingMs > 0;
  const percentElapsed = Math.min(100, Math.max(0, Math.round((elapsedMs / totalDurationMs) * 100)));

  const monthsRemaining = Math.floor(daysRemaining / 30);
  const leftoverDays = daysRemaining % 30;
  let timeRemainingFormatted = '';
  if (daysRemaining <= 0) {
    timeRemainingFormatted = 'Trial expired';
  } else if (monthsRemaining >= 1) {
    timeRemainingFormatted = `${monthsRemaining} month${monthsRemaining > 1 ? 's' : ''}${leftoverDays > 0 ? `, ${leftoverDays} day${leftoverDays > 1 ? 's' : ''}` : ''}`;
  } else {
    timeRemainingFormatted = `${daysRemaining} day${daysRemaining > 1 ? 's' : ''}`;
  }

  p.trial_started_at = startDate.toISOString();
  p.trial_expires_at = expiryDate.toISOString();
  p.trial_days_remaining = daysRemaining;
  p.trial_time_remaining = timeRemainingFormatted;
  p.trial_percentage_elapsed = percentElapsed;
  p.is_trial_active = isTrialActive;

  return p;
};

exports.formatProfile = formatProfile;

const ALLOWED_PROFILE_FIELDS = [
  'title',
  'highest_degree',
  'first_name',
  'initials',
  'surname',
  'gender',
  'marital_status',
  'official_email',
  'secondary_email',
  'phone',
  'nationality',
  'residence_country',
  'hobbies',
  'bio',
  'university_name',
  'campus',
  'city',
  'country',
  'discipline',
  'research_focus',
  'past_positions',
  'present_positions',
  'mentees_count',
  'postdocs_count',
  'phd_count',
  'msc_count',
  'honours_count',
  'conferences_count',
  'publications_count',
  'citations_count',
  'google_h_index',
  'google_i10_index',
  'awards_count',
  'grants_count',
  'patents_count',
  'community_impact_activities'
];

// Create or update the logged in scholar's profile
exports.upsertProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const profileData = { user_id: userId };
    for (const field of ALLOWED_PROFILE_FIELDS) {
      if (req.body[field] !== undefined) {
        profileData[field] = req.body[field];
      }
    }

    let profile = await ScholarProfile.findOne({ where: { user_id: userId } });
    const isNewRegistration = !profile;

    if (profileData.phone) {
      const normalizedPhone = normalizePhone(profileData.phone);
      if (normalizedPhone) {
        profileData.phone = normalizedPhone;
        const phoneMatch = await ScholarProfile.findOne({
          where: { phone: normalizedPhone, user_id: { [Op.ne]: userId } },
          attributes: ['id']
        });
        if (phoneMatch) {
          return res.status(409).json({
            success: false,
            message: 'This phone number is already registered to another scholar profile.'
          });
        }
      }
    }

    if (profileData.secondary_email && String(profileData.secondary_email).trim()) {
      const cleanSecondary = String(profileData.secondary_email).trim().toLowerCase();
      profileData.secondary_email = cleanSecondary;
      const secMatch = await ScholarProfile.findOne({
        where: {
          user_id: { [Op.ne]: userId },
          [Op.or]: [
            sequelize.where(sequelize.fn('LOWER', sequelize.col('official_email')), cleanSecondary),
            sequelize.where(sequelize.fn('LOWER', sequelize.col('secondary_email')), cleanSecondary)
          ]
        },
        attributes: ['id']
      });
      if (secMatch) {
        return res.status(409).json({
          success: false,
          message: 'This secondary email is already associated with another scholar account.'
        });
      }
    }

    if (profile) {
      // If existing profile was missing trial dates, seed from created_at
      if (!profile.trial_started_at) {
        const start = profile.created_at || new Date();
        profile.trial_started_at = start;
        profile.trial_expires_at = new Date(new Date(start).getTime() + 365 * 24 * 60 * 60 * 1000);
      }

      await profile.update(profileData);
    } else {
      // BRAND NEW REGISTRATION:
      // Start 1-Year Free Trial counting from this registration moment
      const now = new Date();
      profileData.fee_paid = true;
      profileData.trial_started_at = now;
      profileData.trial_expires_at = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
      profile = await ScholarProfile.create(profileData);
    }

    // Also update User avatar if provided in profile payload
    if (req.body.avatar_url) {
      await User.update({ avatar_url: req.body.avatar_url }, { where: { id: userId } });
    }

    const updatedProfile = await ScholarProfile.findOne({
      where: { user_id: userId },
      include: [{ model: User, as: 'user', attributes: ['id', 'email', getSafeUserAvatarAttr(sequelize, 'user'), 'role'] }]
    });

    // Invalidate directory & SEO caches so new/updated profile appears immediately
    directoryCache.clear();
    clearSeoCache();

    const formatted = formatProfile(updatedProfile);
    if (formatted) {
      const sSlug = toScholarSlug(formatted);
      const urlsToPing = [
        '/',
        '/directory',
        '/sitemap.xml',
        '/llms.txt',
        '/llms-full.txt',
        sSlug ? `/scholar/${sSlug}` : null,
        formatted.country ? `/country/${toCountrySlug(formatted.country)}` : null,
        formatted.university_name ? `/university/${toUniversitySlug(formatted.university_name)}` : null,
        formatted.discipline ? `/discipline/${toDisciplineSlug(formatted.discipline)}` : null
      ];
      submitIndexNow(urlsToPing).catch(() => {});
    }

    return res.json({
      success: true,
      message: isNewRegistration ? 'Scholar profile registered successfully!' : 'Scholar profile updated successfully.',
      is_new_registration: isNewRegistration,
      profile: formatted
    });
  } catch (error) {
    console.error('Error saving profile:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Get the authenticated scholar's personal profile
exports.getMyProfile = async (req, res) => {
  try {
    const profile = await ScholarProfile.findOne({
      where: { user_id: req.user.id },
      include: [{ model: User, as: 'user', attributes: ['id', 'email', 'avatar_url', 'role'] }]
    });

    return res.json({
      success: true,
      profile: formatProfile(profile)
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Directory in-memory caching + in-flight deduplication for fast concurrent loads
const directoryCache = new Map();
const directoryInFlight = new Map();
const DIRECTORY_CACHE_TTL = 60 * 1000; // 60 seconds fresh
const DIRECTORY_STALE_TTL = 5 * 60 * 1000; // 5 minutes stale-while-revalidate window
let directoryTotalCache = { value: null, timestamp: 0 };

const runCoalescedDirectoryQuery = (cacheKey, loader) => {
  if (directoryInFlight.has(cacheKey)) {
    return directoryInFlight.get(cacheKey);
  }
  const promise = (async () => {
    try {
      const data = await loader();
      directoryCache.set(cacheKey, { timestamp: Date.now(), data });
      if (directoryCache.size > 200) {
        const oldestKey = directoryCache.keys().next().value;
        directoryCache.delete(oldestKey);
      }
      return data;
    } finally {
      directoryInFlight.delete(cacheKey);
    }
  })();
  directoryInFlight.set(cacheKey, promise);
  return promise;
};

/**
 * Serve fresh/stale directory payloads while coalescing concurrent DB refreshes.
 */
const serveCachedDirectory = async (res, cacheKey, loader) => {
  res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
  const cached = directoryCache.get(cacheKey);
  if (cached) {
    const age = Date.now() - cached.timestamp;
    if (age < DIRECTORY_CACHE_TTL) {
      return res.json(cached.data);
    }
    if (age < DIRECTORY_STALE_TTL) {
      runCoalescedDirectoryQuery(cacheKey, loader).catch((err) => {
        console.error('Background directory refresh error:', err.message);
      });
      return res.json(cached.data);
    }
  }
  const responseData = await runCoalescedDirectoryQuery(cacheKey, loader);
  return res.json(responseData);
};

exports.clearDirectoryCache = () => {
  directoryCache.clear();
  directoryInFlight.clear();
  directoryTotalCache = { value: null, timestamp: 0 };
};


const VALID_SORT_FIELDS = ['citations_count', 'publications_count', 'google_h_index', 'created_at'];

function buildDirectoryWhere({
  search = '',
  country = '',
  university = '',
  discipline = '',
  title = '',
  category = '',
  citationTier = '',
  sdg = ''
}) {
  const isPostgres = ScholarProfile.sequelize.getDialect() === 'postgres';
  const matchOp = isPostgres ? Op.iLike : Op.like;
  const conditions = [];

  if (country && country.trim()) {
    conditions.push({ country: { [matchOp]: `%${country.trim()}%` } });
  }
  if (university && university.trim()) {
    conditions.push({ university_name: { [matchOp]: `%${university.trim()}%` } });
  }
  if (discipline && discipline.trim()) {
    conditions.push({ discipline: { [matchOp]: `%${discipline.trim()}%` } });
  }
  if (title && title.trim()) {
    conditions.push({ title: title.trim() });
  }

  if (citationTier === '10000') {
    conditions.push({ citations_count: { [Op.gte]: 10000 } });
  } else if (citationTier === '5000') {
    conditions.push({ citations_count: { [Op.gte]: 5000 } });
  } else if (citationTier === '1000') {
    conditions.push({ citations_count: { [Op.gte]: 1000 } });
  } else if (citationTier === 'H20') {
    conditions.push({ google_h_index: { [Op.gte]: 20 } });
  }

  if (category === 'PROFESSORIAL') {
    conditions.push({
      title: { [Op.in]: ['Full Prof', 'Associate Prof', 'Assistant Prof'] }
    });
  } else if (category === 'DOCTORAL') {
    conditions.push({
      [Op.or]: [
        { title: 'Dr' },
        { highest_degree: { [Op.in]: ['PhD', 'DSc'] } }
      ]
    });
  }

  if (sdg && sdg.trim()) {
    conditions.push({
      [Op.or]: [
        { discipline: { [matchOp]: `%${sdg.trim()}%` } },
        { research_focus: { [matchOp]: `%${sdg.trim()}%` } }
      ]
    });
  }

  if (search && search.trim()) {
    const q = search.trim();
    conditions.push({
      [Op.or]: [
        { first_name: { [matchOp]: `%${q}%` } },
        { surname: { [matchOp]: `%${q}%` } },
        { university_name: { [matchOp]: `%${q}%` } },
        { discipline: { [matchOp]: `%${q}%` } },
        { research_focus: { [matchOp]: `%${q}%` } }
      ]
    });
  }

  return conditions.length > 0 ? { [Op.and]: conditions } : {};
}

function buildDirectoryOrder(sortBy = 'citations_count', order = 'DESC') {
  const sortField = VALID_SORT_FIELDS.includes(sortBy) ? sortBy : 'citations_count';
  const sortOrder = String(order).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
  return [
    [sortField, sortOrder],
    ['google_h_index', 'DESC'],
    ['publications_count', 'DESC'],
    ['id', 'ASC']
  ];
}

// Public directory of scholars with search, filters, and citation ranking
exports.getPublicDirectory = async (req, res) => {
  try {
    const {
      search = '',
      country = '',
      university = '',
      discipline = '',
      title = '',
      category = '',
      citationTier = '',
      sdg = '',
      sortBy = 'citations_count',
      order = 'DESC',
      page = 1,
      limit = 12
    } = req.query;

    const safePage = Math.max(1, parseInt(page, 10) || 1);
    const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 12));

    const cacheKey = JSON.stringify({ search, country, university, discipline, title, category, citationTier, sdg, sortBy, order, page: safePage, limit: safeLimit });

    const loadDirectory = async () => {
      const where = buildDirectoryWhere({ search, country, university, discipline, title, category, citationTier, sdg });
      const offset = (safePage - 1) * safeLimit;
      const orderClause = buildDirectoryOrder(sortBy, order);

      const [count, scholars] = await Promise.all([
        ScholarProfile.count({ where }),
        ScholarProfile.findAll({
          where,
          limit: safeLimit,
          offset,
          order: orderClause,
          attributes: [
            'id',
            'user_id',
            'title',
            'highest_degree',
            'first_name',
            'initials',
            'surname',
            'nationality',
            'official_email',
            'bio',
            'university_name',
            'campus',
            'city',
            'country',
            'discipline',
            'research_focus',
            'citations_count',
            'publications_count',
            'google_h_index',
            'google_i10_index',
            'phd_count',
            'msc_count',
            'mentees_count',
            'postdocs_count',
            'conferences_count',
            'patents_count',
            'created_at'
          ],
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['id', 'email', getSafeUserAvatarAttr(sequelize, 'user'), 'is_verified']
            }
          ]
        })
      ]);

      let directoryTotal = count;
      const hasFilters = Reflect.ownKeys(where).length > 0;
      if (hasFilters) {
        if (directoryTotalCache.value !== null && Date.now() - directoryTotalCache.timestamp < DIRECTORY_CACHE_TTL) {
          directoryTotal = directoryTotalCache.value;
        } else {
          directoryTotal = await ScholarProfile.count();
          directoryTotalCache = { value: directoryTotal, timestamp: Date.now() };
        }
      } else {
        directoryTotalCache = { value: count, timestamp: Date.now() };
      }

      const formattedScholars = scholars.map((s, idx) => ({
        ...formatProfile(s),
        rank: offset + idx + 1
      }));

      return {
        success: true,
        total: count,
        directoryTotal,
        page: safePage,
        totalPages: Math.max(1, Math.ceil(count / safeLimit)),
        scholars: formattedScholars
      };
    };

    return await serveCachedDirectory(res, cacheKey, loadDirectory);
  } catch (error) {
    console.error('Error fetching directory:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Lightweight Ranked Sheet Endpoint grouped in bands of 1,000 for 100k+ scholar scalability
exports.getDirectorySheet = async (req, res) => {
  try {
    const {
      search = '',
      country = '',
      university = '',
      discipline = '',
      title = '',
      category = '',
      citationTier = '',
      sdg = '',
      sortBy = 'citations_count',
      order = 'DESC',
      band = 1,
      bandSize = 1000
    } = req.query;

    const safeBand = Math.max(1, parseInt(band, 10) || 1);
    const safeBandSize = Math.min(1000, Math.max(50, parseInt(bandSize, 10) || 1000));
    const cacheKey = `sheet:${JSON.stringify({ search, country, university, discipline, title, category, citationTier, sdg, sortBy, order, band: safeBand, bandSize: safeBandSize })}`;

    const loadSheet = async () => {
      const where = buildDirectoryWhere({ search, country, university, discipline, title, category, citationTier, sdg });
      const offset = (safeBand - 1) * safeBandSize;
      const orderClause = buildDirectoryOrder(sortBy, order);

      const [total, rows] = await Promise.all([
        ScholarProfile.count({ where }),
        ScholarProfile.findAll({
          where,
          limit: safeBandSize,
          offset,
          order: orderClause,
          raw: true,
          nest: true,
          attributes: [
            'id',
            'user_id',
            'title',
            'highest_degree',
            'first_name',
            'initials',
            'surname',
            'official_email',
            'university_name',
            'country',
            'discipline',
            'citations_count',
            'publications_count',
            'google_h_index',
            'google_i10_index'
          ],
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['email', 'is_verified']
            }
          ]
        })
      ]);

      const rankedRows = rows.map((r, idx) => ({
        ...r,
        rank: offset + idx + 1
      }));

      return {
        success: true,
        total,
        band: safeBand,
        bandSize: safeBandSize,
        totalBands: Math.max(1, Math.ceil(total / safeBandSize)),
        startRank: total > 0 ? offset + 1 : 0,
        endRank: offset + rankedRows.length,
        scholars: rankedRows
      };
    };

    return await serveCachedDirectory(res, cacheKey, loadSheet);
  } catch (error) {
    console.error('Error fetching directory sheet:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Stream scholar's avatar image separately instead of embedding MBs of base64 in directory JSON
exports.getScholarAvatar = async (req, res) => {
  try {
    const scholarId = parseScholarIdFromParam(req.params.id);
    if (!scholarId) return res.status(404).end();

    const scholar = await ScholarProfile.findByPk(scholarId, {
      include: [{ model: User, as: 'user', attributes: ['avatar_url'] }]
    });

    return sendStoredAvatarResponse(res, scholar?.user?.avatar_url);
  } catch (error) {
    return res.status(500).end();
  }
};

// Get single scholar's public profile
exports.getScholarById = async (req, res) => {
  try {
    const scholarId = parseScholarIdFromParam(req.params.id);
    if (!scholarId) {
      return res.status(404).json({ success: false, message: 'Scholar not found.' });
    }
    const scholar = await ScholarProfile.findByPk(scholarId, {
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'email', getSafeUserAvatarAttr(sequelize, 'user'), 'is_verified', 'created_at']
        }
      ]
    });

    if (!scholar) {
      return res.status(404).json({ success: false, message: 'Scholar not found.' });
    }

    const awardedApps = await AwardApplication.findAll({
      where: { user_id: scholar.user_id, status: ['AWARDED', 'APPROVED'] },
      include: [{ model: Award, as: 'award' }],
      order: [['id', 'ASC']]
    });

    const formatted = formatProfile(scholar);
    formatted.laureates = awardedApps.map((app) => ({
      applicationId: app.id,
      status: app.status,
      certificateCode: `AS-2027-${String(app.id).padStart(4, '0')}`,
      awardTitle: app.award?.title || 'Pan-African Academic Award',
      tier: app.award?.tier || 'CONTINENTAL',
      category: app.award?.category || 'PROFESSORIAL',
      edition: '2027 Academic Excellence Cycle'
    }));

    return res.json({
      success: true,
      scholar: formatted
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

let cachedFilterOptions = null;
let cachedFilterOptionsTime = 0;
const FILTER_OPTIONS_TTL = 10 * 60 * 1000; // 10 minutes

// Summary metrics of professors by country and universities for directory filters
exports.getFilterOptions = async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'public, max-age=600, stale-while-revalidate=600');
    if (cachedFilterOptions && Date.now() - cachedFilterOptionsTime < FILTER_OPTIONS_TTL) {
      return res.json(cachedFilterOptions);
    }

    const countries = await ScholarProfile.findAll({
      attributes: ['country'],
      group: ['country'],
      raw: true
    });

    const universities = await ScholarProfile.findAll({
      attributes: ['university_name'],
      group: ['university_name'],
      raw: true
    });

    const disciplines = await ScholarProfile.findAll({
      attributes: ['discipline'],
      group: ['discipline'],
      raw: true
    });

    const result = {
      success: true,
      countries: countries.map(c => c.country).filter(Boolean),
      universities: universities.map(u => u.university_name).filter(Boolean),
      disciplines: disciplines.map(d => d.discipline).filter(Boolean)
    };

    cachedFilterOptions = result;
    cachedFilterOptionsTime = Date.now();

    return res.json(result);
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// External Universities API by Country
exports.getExternalUniversities = async (req, res) => {
  try {
    const { country = 'Nigeria' } = req.query;
    let queryCountry = country;
    if (country.includes('Congo')) {
      queryCountry = 'Congo';
    } else if (country === "Côte d'Ivoire") {
      queryCountry = 'Ivory Coast';
    }

    const http = require('http');
    const apiUrl = `http://universities.hipolabs.com/search?country=${encodeURIComponent(queryCountry)}`;

    http.get(apiUrl, (apiRes) => {
      let data = '';
      apiRes.on('data', chunk => data += chunk);
      apiRes.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          const list = Array.from(new Set(parsed.map(u => u.name))).sort();
          return res.json({ success: true, country, universities: list });
        } catch (_) {
          return res.json({ success: true, country, universities: [] });
        }
      });
    }).on('error', (err) => {
      console.warn('External university fetch error:', err.message);
      return res.json({ success: true, country, universities: [] });
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

