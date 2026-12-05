const { UNIVERSITY_LEADERBOARD, COUNTRY_STATS } = require('../data/continentalData');

exports.getContinentalStats = async (req, res) => {
  try {
    return res.json({
      success: true,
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
