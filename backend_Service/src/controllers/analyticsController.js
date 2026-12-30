const { UNIVERSITY_LEADERBOARD, COUNTRY_STATS } = require('../data/continentalData');
const { User, ScholarProfile, sequelize } = require('../models');
const { isAfricanCountry } = require('../utils/africanCountries');

let liveStatsCache = { data: null, timestamp: 0 };
const LIVE_STATS_TTL = 60 * 1000;

async function computeLiveRegistryStats() {
  if (liveStatsCache.data && Date.now() - liveStatsCache.timestamp < LIVE_STATS_TTL) {
    return liveStatsCache.data;
  }

  // Use SQL GROUP BY aggregation so continental, country, and university metrics scale to 500k+ rows in milliseconds
  const [totalRegisteredUsers, totalsRows, universityRows, countryRows] = await Promise.all([
    User.count({ where: { role: 'SCHOLAR' } }),
    sequelize.query(
      `SELECT
        COUNT(*)::int AS total_scholars,
        SUM(CASE WHEN title IN ('Full Prof', 'Associate Prof', 'Assistant Prof') THEN 1 ELSE 0 END)::int AS total_professors,
        SUM(CASE WHEN title = 'Dr' OR title NOT IN ('Full Prof', 'Associate Prof', 'Assistant Prof') THEN 1 ELSE 0 END)::int AS total_doctors,
        SUM(CASE WHEN highest_degree = 'DSc' THEN 1 ELSE 0 END)::int AS total_dsc_holders,
        SUM(CASE WHEN highest_degree != 'DSc' OR highest_degree IS NULL THEN 1 ELSE 0 END)::int AS total_phd_holders,
        COALESCE(SUM(citations_count), 0)::bigint AS total_citations,
        COALESCE(SUM(publications_count), 0)::bigint AS total_publications,
        COALESCE(AVG(google_h_index), 0)::float AS avg_h_index,
        COALESCE(SUM(phd_count), 0)::bigint AS total_phds_supervised,
        COALESCE(SUM(msc_count), 0)::bigint AS total_mscs_supervised,
        COALESCE(SUM(patents_count), 0)::bigint AS total_patents,
        COUNT(DISTINCT NULLIF(TRIM(university_name), ''))::int AS total_universities,
        COUNT(DISTINCT NULLIF(TRIM(country), ''))::int AS total_countries
      FROM scholar_profiles`,
      { type: sequelize.QueryTypes.SELECT }
    ),
    sequelize.query(
      `SELECT
        TRIM(university_name) AS university_name,
        COALESCE(NULLIF(TRIM(country), ''), 'Africa') AS country,
        COUNT(*)::int AS total_scholars,
        SUM(CASE WHEN title IN ('Full Prof', 'Associate Prof', 'Assistant Prof') THEN 1 ELSE 0 END)::int AS professors_count,
        SUM(CASE WHEN title = 'Dr' OR title NOT IN ('Full Prof', 'Associate Prof', 'Assistant Prof') THEN 1 ELSE 0 END)::int AS doctors_count,
        COALESCE(SUM(citations_count), 0)::bigint AS total_citations,
        COALESCE(SUM(publications_count), 0)::bigint AS total_publications,
        COALESCE(AVG(google_h_index), 0)::float AS avg_h_index,
        COALESCE(SUM(phd_count), 0)::bigint AS total_phds_supervised,
        COALESCE(SUM(msc_count), 0)::bigint AS total_mscs_supervised,
        COALESCE(SUM(patents_count), 0)::bigint AS total_patents,
        MAX(NULLIF(TRIM(discipline), '')) AS top_discipline
      FROM scholar_profiles
      WHERE university_name IS NOT NULL AND TRIM(university_name) != ''
      GROUP BY TRIM(university_name), COALESCE(NULLIF(TRIM(country), ''), 'Africa')
      ORDER BY total_scholars DESC, total_citations DESC
      LIMIT 500`,
      { type: sequelize.QueryTypes.SELECT }
    ),
    sequelize.query(
      `SELECT
        TRIM(country) AS country,
        COUNT(*)::int AS total_scholars,
        SUM(CASE WHEN title IN ('Full Prof', 'Associate Prof', 'Assistant Prof') THEN 1 ELSE 0 END)::int AS professors_count,
        SUM(CASE WHEN title = 'Dr' OR title NOT IN ('Full Prof', 'Associate Prof', 'Assistant Prof') THEN 1 ELSE 0 END)::int AS doctors_count,
        COUNT(DISTINCT NULLIF(TRIM(university_name), ''))::int AS universities_count,
        ARRAY_AGG(DISTINCT NULLIF(TRIM(university_name), '')) FILTER (WHERE NULLIF(TRIM(university_name), '') IS NOT NULL) AS universities,
        COALESCE(SUM(citations_count), 0)::bigint AS total_citations,
        COALESCE(SUM(publications_count), 0)::bigint AS total_publications,
        COALESCE(AVG(google_h_index), 0)::float AS avg_h_index,
        COALESCE(SUM(phd_count), 0)::bigint AS total_phds_supervised,
        COALESCE(SUM(msc_count), 0)::bigint AS total_mscs_supervised,
        COALESCE(SUM(patents_count), 0)::bigint AS total_patents
      FROM scholar_profiles
      WHERE country IS NOT NULL AND TRIM(country) != ''
      GROUP BY TRIM(country)
      ORDER BY total_scholars DESC, total_citations DESC`,
      { type: sequelize.QueryTypes.SELECT }
    )
  ]);

  const totals = totalsRows[0] || {};
  const liveCountries = countryRows.map((c) => ({
    country: c.country,
    isAfrican: isAfricanCountry(c.country),
    totalScholars: Number(c.total_scholars || 0),
    professorsCount: Number(c.professors_count || 0),
    doctorsCount: Number(c.doctors_count || 0),
    universitiesCount: Number(c.universities_count || 0),
    universities: Array.isArray(c.universities) ? [...c.universities].sort().slice(0, 25) : [],
    totalCitations: Number(c.total_citations || 0),
    totalPublications: Number(c.total_publications || 0),
    avgHIndex: Math.round(Number(c.avg_h_index || 0) * 10) / 10,
    totalPhdsSupervised: Number(c.total_phds_supervised || 0),
    totalMscsSupervised: Number(c.total_mscs_supervised || 0),
    totalPatents: Number(c.total_patents || 0)
  }));

  const summarizeRegion = (rows) => {
    let totalScholars = 0;
    let totalProfessors = 0;
    let totalDoctors = 0;
    let totalUniversities = 0;
    let totalCitations = 0;
    let totalPublications = 0;
    let weightedHIndex = 0;
    let totalPhdsSupervised = 0;
    let totalMscsSupervised = 0;
    let totalPatents = 0;

    for (const r of rows) {
      totalScholars += r.totalScholars;
      totalProfessors += r.professorsCount;
      totalDoctors += r.doctorsCount;
      totalUniversities += r.universitiesCount;
      totalCitations += r.totalCitations;
      totalPublications += r.totalPublications;
      weightedHIndex += r.avgHIndex * r.totalScholars;
      totalPhdsSupervised += r.totalPhdsSupervised;
      totalMscsSupervised += r.totalMscsSupervised;
      totalPatents += r.totalPatents;
    }

    return {
      totalScholars,
      totalProfessors,
      totalDoctors,
      totalUniversities,
      totalCountries: rows.length,
      totalCitations,
      totalPublications,
      avgHIndex: totalScholars > 0 ? Math.round((weightedHIndex / totalScholars) * 10) / 10 : 0,
      totalPhdsSupervised,
      totalMscsSupervised,
      totalPatents
    };
  };

  const africanSummary = summarizeRegion(liveCountries.filter((c) => c.isAfrican));
  const nonAfricanSummary = summarizeRegion(liveCountries.filter((c) => !c.isAfrican));

  const liveUniversities = universityRows.map((u) => ({
    universityName: u.university_name,
    country: u.country,
    isAfrican: isAfricanCountry(u.country),
    totalScholars: Number(u.total_scholars || 0),
    professorsCount: Number(u.professors_count || 0),
    doctorsCount: Number(u.doctors_count || 0),
    totalCitations: Number(u.total_citations || 0),
    totalPublications: Number(u.total_publications || 0),
    avgHIndex: Math.round(Number(u.avg_h_index || 0) * 10) / 10,
    totalPhdsSupervised: Number(u.total_phds_supervised || 0),
    totalMscsSupervised: Number(u.total_mscs_supervised || 0),
    totalPatents: Number(u.total_patents || 0),
    topDiscipline: u.top_discipline || 'Multidisciplinary'
  }));

  const result = {
    liveRegistry: {
      totalRegisteredUsers,
      totalScholars: Number(totals.total_scholars || 0),
      totalProfessors: Number(totals.total_professors || 0),
      totalDoctors: Number(totals.total_doctors || 0),
      totalPhdHolders: Number(totals.total_phd_holders || 0),
      totalDscHolders: Number(totals.total_dsc_holders || 0),
      totalUniversities: Number(totals.total_universities ?? liveUniversities.length),
      totalCountries: Number(totals.total_countries ?? liveCountries.length),
      totalCitations: Number(totals.total_citations || 0),
      totalPublications: Number(totals.total_publications || 0),
      avgHIndex: Math.round(Number(totals.avg_h_index || 0) * 10) / 10,
      totalPhdsSupervised: Number(totals.total_phds_supervised || 0),
      totalMscsSupervised: Number(totals.total_mscs_supervised || 0),
      totalPatents: Number(totals.total_patents || 0),
      africanSummary,
      nonAfricanSummary
    },
    liveCountries,
    liveUniversities
  };

  liveStatsCache = { data: result, timestamp: Date.now() };
  return result;
}

exports.getContinentalStats = async (req, res) => {
  try {
    const live = await computeLiveRegistryStats();
    return res.json({
      success: true,
      ...live,
      summary: {
        totalProfessorsMapped: '850,000+',
        totalPhdsMapped: '650,000+',
        totalScholarsEnrolled: '1.5M+',
        totalApplicationsEvaluated: '580+',
        totalLaureatesHonored: '25+',
        africanNationsRepresented: 54,
        totalResearchGrantsConferred: '$4.2M USD'
      },
      universityLeaderboard: UNIVERSITY_LEADERBOARD,
      countryStats: COUNTRY_STATS
    });
  } catch (error) {
    console.error('Continental analytics error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};
