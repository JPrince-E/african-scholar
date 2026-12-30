const { Award, AwardApplication, ScholarProfile, User, RefereeEndorsement } = require('../models');
const emailService = require('../services/emailService');
const { createUserNotification } = require('./notificationController');
const { buildCertificateCode, buildVerificationDigest } = require('../utils/certificateAuth');
const { verifyPaystackReference } = require('./paymentController');
const { isAfricanCountry } = require('../utils/africanCountries');

const safeParseJson = (val, fallback) => {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'string') {
    try { return JSON.parse(val); } catch (_) { return fallback; }
  }
  return val;
};

const formatAward = (award) => {
  const a = award.toJSON ? award.toJSON() : { ...award };
  if (typeof a.award_value === 'string') {
    try { a.award_value = JSON.parse(a.award_value); } catch (_) {}
  }
  if (typeof a.evaluation_index === 'string') {
    try { a.evaluation_index = JSON.parse(a.evaluation_index); } catch (_) {}
  }
  return a;
};

// List active awards
exports.listAwards = async (req, res) => {
  try {
    const { category } = req.query;
    const whereClause = { is_active: true };
    if (category) {
      whereClause.category = category.toUpperCase();
    }

    const awards = await Award.findAll({
      where: whereClause,
      order: [['id', 'ASC']]
    });

    return res.json({
      success: true,
      awards: awards.map(formatAward)
    });
  } catch (error) {
    console.error('Error fetching awards:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Get single award
exports.getAwardById = async (req, res) => {
  try {
    const { id } = req.params;
    const award = await Award.findByPk(id);

    if (!award) {
      return res.status(404).json({ success: false, message: 'Award category not found.' });
    }

    return res.json({
      success: true,
      award: formatAward(award)
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Apply for an award nomination
exports.applyForAward = async (req, res) => {
  try {
    const userId = req.user.id;
    const { award_id, supporting_evidence } = req.body;

    if (!award_id || !supporting_evidence) {
      return res.status(400).json({
        success: false,
        message: 'Award ID and supporting evidence are required.'
      });
    }

    // Check scholar profile exists
    const profile = await ScholarProfile.findOne({ where: { user_id: userId } });
    if (!profile) {
      return res.status(400).json({
        success: false,
        message: 'Please complete your scholar profile before applying for an award.'
      });
    }

    // Check if award exists
    const award = await Award.findByPk(award_id);
    if (!award) {
      return res.status(404).json({ success: false, message: 'Award not found.' });
    }

    const isServiceAward = String(award.title || '').toLowerCase().includes('professorial service award');

    // Diaspora eligibility rule: Non-African university scholars are only qualified for Global Awards
    if (!isAfricanCountry(profile.country) && award.tier !== 'GLOBAL') {
      return res.status(403).json({
        success: false,
        message: 'Scholars affiliated with non-African universities are only qualified for Global Awards.'
      });
    }

    // Dedicated validation for Professorial Service Award (Serving or Retired)
    if (isServiceAward) {
      const ev = supporting_evidence || {};
      const requiredFields = [
        ['service_status', 'Service status (Serving or Retired)'],
        ['full_names', 'Full names'],
        ['university_affiliation', 'University affiliation'],
        ['department', 'Department/Discipline'],
        ['faculty', 'Faculty/College'],
        ['country', 'Country'],
        ['phone', 'Phone number'],
        ['alt_phone', 'Alternative phone number'],
        ['email', 'Email address'],
        ['alt_email', 'Alternative email address'],
        ['vc_at_promotion', 'VC at the year of full professor promotion'],
        ['registrar_at_promotion', 'Registrar at the year of full professor promotion'],
        ['dean_at_promotion', 'Dean at the year of full professor promotion'],
        ['hod_at_promotion', 'HoD at the year of full professor promotion'],
        ['contact_person_name', 'Contact person full name at the University'],
        ['contact_person_email', 'Contact person email at the University'],
        ['contact_person_phone', 'Contact person phone number at the University']
      ];
      for (const [key, label] of requiredFields) {
        if (!ev[key] || !String(ev[key]).trim()) {
          return res.status(400).json({
            success: false,
            message: `${label} is required for the Professorial Service Award.`
          });
        }
      }
      const years = Number(ev.years_of_service);
      if (!Number.isFinite(years) || years < 10) {
        return res.status(400).json({
          success: false,
          message: 'Years of service must be 10 years and above (>= 10 years).'
        });
      }
      const attachments = Array.isArray(ev.attachments) ? ev.attachments.filter((a) => a && (a.url || typeof a === 'string')) : [];
      if (attachments.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'At least one supporting letter attachment (Promotion, Notification, Confirmation, VC-signed, or Dean-signed letter) is required.'
        });
      }
    }

    // Check for existing application (immutable, no duplicates allowed)
    const existing = await AwardApplication.findOne({
      where: { user_id: userId, award_id }
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'You have already submitted an application for this award. Submitted applications cannot be edited or resubmitted.'
      });
    }

    // Requirement 15: Users registered > 1 year (or whose trial was previously redeemed) must pay $1 USD per application.
    const user = await User.findByPk(userId);
    const registeredAt = new Date(user?.createdAt || user?.created_at || (profile && profile.created_at) || Date.now());
    const now = new Date();
    const ONE_YEAR_MS = 365.25 * 24 * 60 * 60 * 1000;
    const trialNotExpired = profile?.trial_expires_at ? now < new Date(profile.trial_expires_at) : true;
    const isFirstYear = trialNotExpired && (now.getTime() - registeredAt.getTime()) < ONE_YEAR_MS;

    const { payment_reference } = req.body;

    if (!isFirstYear) {
      if (!payment_reference) {
        return res.status(402).json({
          success: false,
          requires_payment: true,
          is_first_year: false,
          fee_amount_usd: 1.00,
          message: 'Your complimentary 1-year award application window has elapsed. An administrative verification fee of $1 USD is required to submit this nomination.'
        });
      }

      const duplicateRef = await AwardApplication.findOne({
        where: { payment_reference, payment_status: 'PAID' },
        attributes: ['id']
      });
      if (duplicateRef) {
        return res.status(402).json({
          success: false,
          requires_payment: true,
          message: 'This payment reference has already been used for another nomination.'
        });
      }

      const verification = await verifyPaystackReference(payment_reference, {
        expectedAmountUsd: 1.0,
        expectedPurpose: 'AWARD_APP'
      });
      if (!verification.verified) {
        return res.status(402).json({
          success: false,
          requires_payment: true,
          is_first_year: false,
          fee_amount_usd: 1.00,
          message: verification.message || 'Payment verification failed. Please complete the $1 USD verification fee.'
        });
      }
    }

    const application = await AwardApplication.create({
      user_id: userId,
      award_id,
      supporting_evidence,
      status: 'SUBMITTED',
      submitted_at: new Date(),
      is_first_year: isFirstYear,
      payment_status: isFirstYear ? 'FREE_FIRST_YEAR' : 'PAID',
      payment_reference: isFirstYear ? 'FREE_FIRST_YEAR_WAIVER' : (payment_reference || 'PAID_1_USD'),
      application_fee_usd: isFirstYear ? 0.00 : 1.00
    });

    // Send confirmation email and create in-app notification asynchronously
    if (user) {
      emailService.sendApplicationSubmittedEmail({
        email: user.email,
        name: `${profile.title} ${profile.first_name} ${profile.surname}`,
        awardTitle: award.title,
        tier: award.tier,
        applicationId: application.id
      }).catch(err => console.error('Failed sending nomination confirmation email:', err.message));

      createUserNotification({
        userId,
        title: 'Nomination Submitted',
        message: `Your nomination for ${award.title} has been submitted for review.`,
        type: 'SUBMISSION',
        link: '/dashboard'
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Your award nomination application has been submitted successfully and is locked for review.',
      application
    });
  } catch (error) {
    console.error('Application submission error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Check if user is within their first year (free) or requires $1 payment
exports.checkApplicationEligibility = async (req, res) => {
  try {
    const userId = req.user.id;
    const [user, profile] = await Promise.all([
      User.findByPk(userId),
      ScholarProfile.findOne({ where: { user_id: userId }, attributes: ['trial_expires_at'] })
    ]);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const registeredAt = new Date(user.createdAt || user.created_at || Date.now());
    const now = new Date();
    const ONE_YEAR_MS = 365.25 * 24 * 60 * 60 * 1000;
    const trialNotExpired = profile?.trial_expires_at ? now < new Date(profile.trial_expires_at) : true;
    const isFirstYear = trialNotExpired && (now.getTime() - registeredAt.getTime()) < ONE_YEAR_MS;
    const oneYearAnniversary = profile?.trial_expires_at
      ? new Date(profile.trial_expires_at)
      : new Date(registeredAt.getTime() + ONE_YEAR_MS);

    return res.json({
      success: true,
      registered_at: registeredAt,
      is_first_year: isFirstYear,
      one_year_anniversary: oneYearAnniversary,
      fee_amount_usd: isFirstYear ? 0.00 : 1.00,
      message: isFirstYear
        ? 'First year privilege active: Award nominations are completely free.'
        : 'Complimentary 1-year window elapsed: $1 USD processing fee applies.'
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Get current user's submitted applications (private to the user)
exports.getMyApplications = async (req, res) => {
  try {
    const userId = req.user.id;
    const applications = await AwardApplication.findAll({
      where: { user_id: userId },
      include: [
        { model: Award, as: 'award' },
        {
          model: RefereeEndorsement,
          as: 'referees',
          attributes: ['id', 'referee_name', 'referee_email', 'referee_institution', 'referee_title', 'status', 'submitted_at']
        }
      ],
      order: [['submitted_at', 'DESC']]
    });

    const formatted = applications.map((app) => {
      const json = app.toJSON ? app.toJSON() : { ...app };
      json.supporting_evidence = safeParseJson(json.supporting_evidence, {});
      json.score_details = safeParseJson(json.score_details, null);
      if (json.award) {
        json.award = formatAward(json.award);
      }
      if (json.status === 'APPROVED' || json.status === 'AWARDED') {
        json.certificate_code = buildCertificateCode(json);
        json.verification_digest = buildVerificationDigest(json, json.certificate_code);
      }
      return json;
    });

    return res.json({
      success: true,
      applications: formatted
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Admin: Get all awards (including inactive)
exports.getAllAwardsAdmin = async (req, res) => {
  try {
    const awards = await Award.findAll({
      order: [['id', 'ASC']]
    });
    return res.json({
      success: true,
      awards: awards.map(formatAward)
    });
  } catch (error) {
    console.error('Error fetching admin awards:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Admin: Create new award
exports.createAward = async (req, res) => {
  try {
    const { category, tier, title, country, description, award_value, evaluation_index, year, is_active } = req.body;

    if (!tier || !title || !evaluation_index) {
      return res.status(400).json({
        success: false,
        message: 'Award tier, title, and evaluation index criteria are required.'
      });
    }

    const award = await Award.create({
      category: category || 'PROFESSORIAL',
      tier,
      title,
      country: country || null,
      description: description || '',
      award_value: award_value || { prize_amount: '$5,000', plaque: 'Official Plaque', podcast_interview: 'Yes', icon_items: 'Yes' },
      evaluation_index: evaluation_index || [],
      year: year || 2027,
      is_active: is_active !== undefined ? is_active : true
    });

    return res.status(201).json({
      success: true,
      message: 'Award category created successfully.',
      award: formatAward(award)
    });
  } catch (error) {
    console.error('Error creating award:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Admin: Update award
exports.updateAward = async (req, res) => {
  try {
    const { id } = req.params;
    const { category, tier, title, country, description, award_value, evaluation_index, year, is_active } = req.body;

    const award = await Award.findByPk(id);
    if (!award) {
      return res.status(404).json({ success: false, message: 'Award not found.' });
    }

    if (category) award.category = category;
    if (tier) award.tier = tier;
    if (title) award.title = title;
    if (country !== undefined) award.country = country;
    if (description !== undefined) award.description = description;
    if (award_value !== undefined) award.award_value = award_value;
    if (evaluation_index !== undefined) award.evaluation_index = evaluation_index;
    if (year !== undefined) award.year = year;
    if (is_active !== undefined) award.is_active = is_active;

    await award.save();

    return res.json({
      success: true,
      message: 'Award category updated successfully.',
      award: formatAward(award)
    });
  } catch (error) {
    console.error('Error updating award:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Admin: Delete award
exports.deleteAward = async (req, res) => {
  try {
    const { id } = req.params;
    const award = await Award.findByPk(id);
    if (!award) {
      return res.status(404).json({ success: false, message: 'Award not found.' });
    }

    await award.destroy();

    return res.json({
      success: true,
      message: 'Award category deleted successfully.'
    });
  } catch (error) {
    console.error('Error deleting award:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};
