const { UNIVERSITY_LEADERBOARD, COUNTRY_STATS } = require('../data/continentalData');
const { User, ScholarProfile } = require('../models');

const PROFESSOR_TITLES = new Set(['Full Prof', 'Associate Prof', 'Assistant Prof']);
let liveStatsCache = { data: null, timestamp: 0 };
const LIVE_STATS_TTL = 60 * 1000;

async function computeLiveRegistryStats() {
  if (liveStatsCache.data && Date.now() - liveStatsCache.timestamp < LIVE_STATS_TTL) {
    return liveStatsCache.data;
  }

  const [totalRegisteredUsers, profiles] = await Promise.all([
    User.count({ where: { role: 'SCHOLAR' } }),
    ScholarProfile.findAll({
      attributes: [
        'title',
        'highest_degree',
        'country',
        'university_name',
        'discipline',
        'citations_count',
        'publications_count',
        'google_h_index',
        'phd_count',
        'msc_count',
        'patents_count'
      ],
      raw: true
    })
  ]);

  let totalProfessors = 0;
  let totalDoctors = 0;
  let totalPhdHolders = 0;
  let totalDscHolders = 0;
  let totalCitations = 0;
  let totalPublications = 0;
  let totalPhdsSupervised = 0;
  let totalMscsSupervised = 0;
  let totalPatents = 0;

  const countryMap = new Map();
  const uniMap = new Map();

  for (const p of profiles) {
    const isProf = PROFESSOR_TITLES.has(p.title);
    if (isProf) totalProfessors += 1;
    else totalDoctors += 1;

    if (p.highest_degree === 'DSc') totalDscHolders += 1;
    else totalPhdHolders += 1;

    const citations = Number(p.citations_count || 0);
    const pubs = Number(p.publications_count || 0);
    const hIndex = Number(p.google_h_index || 0);
    const phdsSup = Number(p.phd_count || 0);
    const mscsSup = Number(p.msc_count || 0);
    const patents = Number(p.patents_count || 0);

    totalCitations += citations;
    totalPublications += pubs;
    totalPhdsSupervised += phdsSup;
    totalMscsSupervised += mscsSup;
    totalPatents += patents;

    const countryName = String(p.country || '').trim();
    const uniName = String(p.university_name || '').trim();

    if (countryName) {
      if (!countryMap.has(countryName)) {
        countryMap.set(countryName, {
          country: countryName,
          totalScholars: 0,
          professorsCount: 0,
          doctorsCount: 0,
          universitiesSet: new Set(),
          totalCitations: 0,
          totalPublications: 0,
          hIndexSum: 0,
          totalPhdsSupervised: 0,
          totalMscsSupervised: 0,
          totalPatents: 0
        });
      }
      const cEntry = countryMap.get(countryName);
      cEntry.totalScholars += 1;
      if (isProf) cEntry.professorsCount += 1;
      else cEntry.doctorsCount += 1;
      if (uniName) cEntry.universitiesSet.add(uniName);
      cEntry.totalCitations += citations;
      cEntry.totalPublications += pubs;
      cEntry.hIndexSum += hIndex;
      cEntry.totalPhdsSupervised += phdsSup;
      cEntry.totalMscsSupervised += mscsSup;
      cEntry.totalPatents += patents;
    }

    if (uniName) {
      const uniKey = `${uniName.toLowerCase()}||${countryName.toLowerCase()}`;
      if (!uniMap.has(uniKey)) {
        uniMap.set(uniKey, {
          universityName: uniName,
          country: countryName || 'Africa',
          totalScholars: 0,
          professorsCount: 0,
          doctorsCount: 0,
          totalCitations: 0,
          totalPublications: 0,
          hIndexSum: 0,
          totalPhdsSupervised: 0,
          totalMscsSupervised: 0,
          totalPatents: 0,
          disciplineCounts: new Map()
        });
      }
      const uEntry = uniMap.get(uniKey);
      uEntry.totalScholars += 1;
      if (isProf) uEntry.professorsCount += 1;
      else uEntry.doctorsCount += 1;
      uEntry.totalCitations += citations;
      uEntry.totalPublications += pubs;
      uEntry.hIndexSum += hIndex;
      uEntry.totalPhdsSupervised += phdsSup;
      uEntry.totalMscsSupervised += mscsSup;
      uEntry.totalPatents += patents;
      const disc = String(p.discipline || '').trim();
      if (disc) {
        uEntry.disciplineCounts.set(disc, (uEntry.disciplineCounts.get(disc) || 0) + 1);
      }
    }
  }

  const liveCountries = Array.from(countryMap.values())
    .map((c) => ({
      country: c.country,
      totalScholars: c.totalScholars,
      professorsCount: c.professorsCount,
      doctorsCount: c.doctorsCount,
      universitiesCount: c.universitiesSet.size,
      universities: Array.from(c.universitiesSet).sort(),
      totalCitations: c.totalCitations,
      totalPublications: c.totalPublications,
      avgHIndex: c.totalScholars > 0 ? Math.round((c.hIndexSum / c.totalScholars) * 10) / 10 : 0,
      totalPhdsSupervised: c.totalPhdsSupervised,
      totalMscsSupervised: c.totalMscsSupervised,
      totalPatents: c.totalPatents
    }))
    .sort((a, b) => b.totalScholars - a.totalScholars || b.totalCitations - a.totalCitations);

  const liveUniversities = Array.from(uniMap.values())
    .map((u) => {
      let topDiscipline = 'Multidisciplinary';
      let bestCount = 0;
      for (const [disc, cnt] of u.disciplineCounts.entries()) {
        if (cnt > bestCount) {
          bestCount = cnt;
          topDiscipline = disc;
        }
      }
      return {
        universityName: u.universityName,
        country: u.country,
        totalScholars: u.totalScholars,
        professorsCount: u.professorsCount,
        doctorsCount: u.doctorsCount,
        totalCitations: u.totalCitations,
        totalPublications: u.totalPublications,
        avgHIndex: u.totalScholars > 0 ? Math.round((u.hIndexSum / u.totalScholars) * 10) / 10 : 0,
        totalPhdsSupervised: u.totalPhdsSupervised,
        totalMscsSupervised: u.totalMscsSupervised,
        totalPatents: u.totalPatents,
        topDiscipline
      };
    })
    .sort((a, b) => b.totalScholars - a.totalScholars || b.totalCitations - a.totalCitations);

  const totalHIndexSum = profiles.reduce((acc, p) => acc + Number(p.google_h_index || 0), 0);

  const result = {
    liveRegistry: {
      totalRegisteredUsers,
      totalScholars: profiles.length,
      totalProfessors,
      totalDoctors,
      totalPhdHolders,
      totalDscHolders,
      totalUniversities: liveUniversities.length,
      totalCountries: liveCountries.length,
      totalCitations,
      totalPublications,
      avgHIndex: profiles.length > 0 ? Math.round((totalHIndexSum / profiles.length) * 10) / 10 : 0,
      totalPhdsSupervised,
      totalMscsSupervised,
      totalPatents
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
