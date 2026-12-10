const { User, ScholarProfile, Award, AwardApplication, RefereeEndorsement, JuryReview, sequelize } = require('../models');
const { buildCertificateCode, buildVerificationDigest } = require('../utils/certificateAuth');

const safeParseJson = (val, fallback) => {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'string') {
    try { return JSON.parse(val); } catch (_) { return fallback; }
  }
  return val;
};

const formatAdminApplication = (app) => {
  const json = app.toJSON ? app.toJSON() : { ...app };
  json.supporting_evidence = safeParseJson(json.supporting_evidence, {});
  json.score_details = safeParseJson(json.score_details, null);
  if (json.award) {
    json.award.award_value = safeParseJson(json.award.award_value, {});
    json.award.evaluation_index = safeParseJson(json.award.evaluation_index, []);
  }
  if (json.status === 'APPROVED' || json.status === 'AWARDED') {
    json.certificate_code = buildCertificateCode(json);
    json.verification_digest = buildVerificationDigest(json, json.certificate_code);
  }
  return json;
};
const { Op } = require('sequelize');
const emailService = require('../services/emailService');
const { toScholarSlug } = require('../utils/slug');
const { submitIndexNow } = require('../utils/indexNow');
const { clearSeoCache } = require('./seoController');
const { createUserNotification } = require('./notificationController');

// Aggregated Platform Analytics for Admin Dashboard
exports.getAnalytics = async (req, res) => {
  try {
    const totalProfessors = await ScholarProfile.count();
    const totalUsers = await User.count();
    const totalApplications = await AwardApplication.count();
    const totalAwards = await Award.count();

    // Professors count by Country
    const professorsByCountry = await ScholarProfile.findAll({
      attributes: [
        'country',
        [sequelize.fn('COUNT', sequelize.col('id')), 'count']
      ],
      group: ['country'],
      order: [[sequelize.literal('count'), 'DESC']],
      raw: true
    });

    // Professors count by University
    const professorsByUniversity = await ScholarProfile.findAll({
      attributes: [
        'university_name',
        'country',
        [sequelize.fn('COUNT', sequelize.col('id')), 'count']
      ],
      group: ['university_name', 'country'],
      order: [[sequelize.literal('count'), 'DESC']],
      limit: 10,
      raw: true
    });

    // Aggregate academic impact metrics
    const impactMetrics = await ScholarProfile.findOne({
      attributes: [
        [sequelize.fn('SUM', sequelize.col('publications_count')), 'total_publications'],
        [sequelize.fn('SUM', sequelize.col('citations_count')), 'total_citations'],
        [sequelize.fn('AVG', sequelize.col('google_h_index')), 'avg_h_index'],
        [sequelize.fn('SUM', sequelize.col('patents_count')), 'total_patents'],
        [sequelize.fn('SUM', sequelize.col('grants_count')), 'total_grants']
      ],
      raw: true
    });

    // Applications count by status
    const applicationsByStatus = await AwardApplication.findAll({
      attributes: [
        'status',
        [sequelize.fn('COUNT', sequelize.col('id')), 'count']
      ],
      group: ['status'],
      raw: true
    });

    // Applications count by Award Tier
    const applicationsByTier = await AwardApplication.findAll({
      include: [{ model: Award, as: 'award', attributes: ['tier', 'title'] }],
      attributes: [
        [sequelize.fn('COUNT', sequelize.col('AwardApplication.id')), 'count']
      ],
      group: ['award.tier', 'award.id', 'award.title'],
      raw: true
    });

    return res.json({
      success: true,
      analytics: {
        totalProfessors,
        totalUsers,
        totalApplications,
        totalAwards,
        professorsByCountry,
        professorsByUniversity,
        impactMetrics: {
          total_publications: parseInt(impactMetrics.total_publications || 0),
          total_citations: parseInt(impactMetrics.total_citations || 0),
          avg_h_index: Math.round((parseFloat(impactMetrics.avg_h_index) || 0) * 10) / 10,
          total_patents: parseInt(impactMetrics.total_patents || 0),
          total_grants: parseInt(impactMetrics.total_grants || 0)
        },
        applicationsByStatus,
        applicationsByTier
      }
    });
  } catch (error) {
    console.error('Error fetching admin analytics:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Get all applications for review
exports.getAllApplications = async (req, res) => {
  try {
    const { status, award_id, country } = req.query;
    const where = {};
    const profileWhere = {};

    if (status) where.status = status;
    if (award_id) where.award_id = award_id;
    if (country) profileWhere.country = country;

    const applications = await AwardApplication.findAll({
      where,
      include: [
        {
          model: Award,
          as: 'award'
        },
        {
          model: User,
          as: 'applicant',
          attributes: ['id', 'email', 'avatar_url'],
          include: [
            {
              model: ScholarProfile,
              as: 'profile',
              where: Object.keys(profileWhere).length ? profileWhere : undefined
            }
          ]
        },
        {
          model: RefereeEndorsement,
          as: 'referees',
          attributes: [
            'id',
            'referee_name',
            'referee_email',
            'referee_institution',
            'referee_title',
            'status',
            'ratings',
            'confidential_comments',
            'submitted_at'
          ]
        },
        {
          model: JuryReview,
          as: 'juryReviews',
          attributes: [
            'id',
            'juror_name',
            'juror_region',
            'composite_score',
            'recommendation',
            'confidential_notes',
            'created_at'
          ]
        }
      ],
      order: [['submitted_at', 'DESC']]
    });

    return res.json({
      success: true,
      applications: applications.map(formatAdminApplication)
    });
  } catch (error) {
    console.error('Error getting applications:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Get single application with full details
exports.getApplicationById = async (req, res) => {
  try {
    const { id } = req.params;

    const application = await AwardApplication.findByPk(id, {
      include: [
        { model: Award, as: 'award' },
        {
          model: User,
          as: 'applicant',
          attributes: ['id', 'email', 'avatar_url'],
          include: [{ model: ScholarProfile, as: 'profile' }]
        }
      ]
    });

    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found.' });
    }

    return res.json({
      success: true,
      application
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Review an application
exports.reviewApplication = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, admin_comments, score_details } = req.body;

    const application = await AwardApplication.findByPk(id, {
      include: [
        { model: Award, as: 'award' },
        {
          model: User,
          as: 'applicant',
          attributes: ['id', 'email'],
          include: [{ model: ScholarProfile, as: 'profile' }]
        }
      ]
    });

    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found.' });
    }

    const updates = {};
    if (status) updates.status = status;
    if (admin_comments !== undefined) updates.admin_comments = admin_comments;
    if (score_details !== undefined) updates.score_details = score_details;

    await application.update(updates);

    // Send email and create in-app notification asynchronously
    if (application.applicant?.email) {
      const profile = application.applicant.profile;
      const scholarName = profile ? `${profile.title} ${profile.first_name} ${profile.surname}` : application.applicant.email;
      emailService.sendApplicationVerdictEmail({
        email: application.applicant.email,
        name: scholarName,
        awardTitle: application.award?.title || 'Academic Award',
        tier: application.award?.tier || 'National',
        status: status || application.status,
        adminComments: admin_comments || application.admin_comments,
        scoreDetails: score_details || application.score_details
      }).catch(e => console.error('Failed sending verdict email:', e.message));
    }

    if (status && application.user_id) {
      const awardTitle = application.award?.title || 'Academic Award';
      const statusMessages = {
        UNDER_REVIEW: `Your nomination for ${awardTitle} is now under committee review.`,
        APPROVED: `Your nomination for ${awardTitle} has been approved.`,
        REJECTED: `Your nomination for ${awardTitle} requires updates or did not pass review.`
      };
      createUserNotification({
        userId: application.user_id,
        title: `Application ${status.replace('_', ' ')}`,
        message: statusMessages[status] || `Status updated to ${status} for ${awardTitle}.`,
        type: 'REVIEW',
        link: '/dashboard'
      });
    }

    return res.json({
      success: true,
      message: 'Application review updated successfully.',
      application: formatAdminApplication(application)
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Declare an application as winner
exports.declareWinner = async (req, res) => {
  try {
    const { id } = req.params;
    const { admin_comments } = req.body;

    const application = await AwardApplication.findByPk(id, {
      include: [
        { model: Award, as: 'award' },
        {
          model: User,
          as: 'applicant',
          attributes: ['id', 'email'],
          include: [{ model: ScholarProfile, as: 'profile' }]
        }
      ]
    });

    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found.' });
    }

    const verdictComment = admin_comments || 'Selected as Official Winner of the Year.';
    await application.update({
      status: 'AWARDED',
      admin_comments: verdictComment
    });

    // Send official Laureate notification email asynchronously
    if (application.applicant?.email) {
      const profile = application.applicant.profile;
      const scholarName = profile ? `${profile.title} ${profile.first_name} ${profile.surname}` : application.applicant.email;
      const certCode = buildCertificateCode(application);

      let prizeAmount = '$5,000';
      if (application.award?.award_value) {
        const val = typeof application.award.award_value === 'string' ? JSON.parse(application.award.award_value) : application.award.award_value;
        prizeAmount = val.prize_amount || '$5,000';
      }

      emailService.sendLaureateAwardEmail({
        email: application.applicant.email,
        name: scholarName,
        awardTitle: application.award?.title || 'Academic Award',
        tier: application.award?.tier || 'Continental',
        prizeAmount,
        citation: verdictComment,
        certificateCode: certCode
      }).catch(e => console.error('Failed sending laureate award email:', e.message));

      if (application.user_id) {
        createUserNotification({
          userId: application.user_id,
          title: 'Award Winner Selected',
          message: `Your nomination for ${application.award?.title || 'Academic Award'} has been selected as an official award winner.`,
          type: 'AWARD',
          link: '/dashboard'
        });
      }

      const sSlug = profile ? toScholarSlug(profile) : null;
      clearSeoCache();
      submitIndexNow([
        '/verify',
        `/verify/${certCode}`,
        '/awards',
        '/llms.txt',
        '/llms-full.txt',
        sSlug ? `/scholar/${sSlug}` : null
      ]).catch(() => {});
    }

    return res.json({
      success: true,
      message: 'Candidate has been officially awarded the Winner status.',
      application: formatAdminApplication(application)
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.getEmailStatus = async (req, res) => {
  return res.json({
    success: true,
    diagnostics: emailService.getEmailDiagnostics()
  });
};

exports.sendTestEmailAdmin = async (req, res) => {
  try {
    const targetEmail = (req.body?.to || req.user?.email || '').trim();
    if (!targetEmail) {
      return res.status(400).json({ success: false, message: 'Recipient email address is required.' });
    }
    const result = await emailService.sendTestEmail({ to: targetEmail });
    return res.status(result.success ? 200 : 502).json({
      success: Boolean(result.success),
      result,
      diagnostics: emailService.getEmailDiagnostics(),
      message: result.success
        ? (result.simulated
            ? `Email simulated (no RESEND_API_KEY or SMTP credentials configured).`
            : `Test email sent to ${targetEmail} via ${result.provider}.`)
        : `Failed to send test email: ${result.error}`
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
