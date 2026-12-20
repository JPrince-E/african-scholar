const path = require('path');
const jwt = require('jsonwebtoken');
const { DataTypes, Op } = require('sequelize');
const { Advertisement, User, sequelize } = require('../models');
const emailService = require('../services/emailService');
const { createUserNotification } = require('./notificationController');
const { verifyPaystackReference } = require('./paymentController');
const { getJwtSecret } = require('../config/jwt');
const { AD_PLANS, USD_TO_NGN_RATE, VALID_PLACEMENTS, calculateAdQuote, computeScheduleWindow } = require('../config/adPlans');

const formatCampaignCode = (id) => `PAS-AD-${String(id).padStart(4, '0')}`;

const extractOptionalUserId = (req) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, getJwtSecret());
    return decoded?.id || null;
  } catch (_) {
    return null;
  }
};

const resolveUserIdForAd = async (ad) => {
  if (ad?.user_id) return ad.user_id;
  const email = String(ad?.contact_email || '').trim().toLowerCase();
  if (!email) return null;
  const user = await User.findOne({ where: { email }, attributes: ['id'] }).catch(() => null);
  return user?.id || null;
};

const normalizeTargetUrl = (raw) => {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
};

const isCurrentlyWithinSchedule = (ad, now = new Date()) => {
  if (ad.starts_at && new Date(ad.starts_at) > now) return false;
  if (ad.expires_at && new Date(ad.expires_at) <= now) return false;

  if (
    ad.pricing_tier === 'HOURLY' &&
    ad.daily_start_hour !== null &&
    ad.daily_start_hour !== undefined &&
    ad.daily_end_hour !== null &&
    ad.daily_end_hour !== undefined
  ) {
    const utcHour = now.getUTCHours();
    if (utcHour < Number(ad.daily_start_hour) || utcHour >= Number(ad.daily_end_hour)) {
      return false;
    }
  }
  return true;
};

const verifyAdPaymentSettlement = async (reference, expectedAmountUsd, excludeAdId = null) => {
  if (!reference || reference.startsWith('INVOICE_') || reference.startsWith('PENDING_')) {
    return 'PENDING';
  }
  const existingPaid = await Advertisement.findOne({
    where: {
      payment_reference: reference,
      payment_status: 'PAID',
      ...(excludeAdId ? { id: { [Op.ne]: excludeAdId } } : {})
    },
    attributes: ['id']
  });
  if (existingPaid) {
    return 'PENDING';
  }
  const verification = await verifyPaystackReference(reference, {
    expectedAmountUsd,
    expectedPurpose: 'ADVERTISEMENT'
  });
  return verification.verified ? 'PAID' : 'PENDING';
};

/**
 * Automated post-approval lifecycle sweeper:
 * Deactivates expired campaigns and dispatches completion summaries.
 */
exports.runAdLifecycleAutomation = async () => {
  try {
    const now = new Date();
    const expiredAds = await Advertisement.findAll({
      where: {
        status: 'APPROVED',
        is_active: true,
        expires_at: { [Op.lte]: now }
      }
    });

    for (const ad of expiredAds) {
      await ad.update({ is_active: false });
      const code = ad.campaign_code || formatCampaignCode(ad.id);

      emailService
        .sendAdvertisementExpiredEmail({
          contactEmail: ad.contact_email,
          contactName: ad.contact_name,
          businessName: ad.business_name,
          headline: ad.headline,
          campaignCode: code,
          impressionsCount: ad.impressions_count,
          clicksCount: ad.clicks_count
        })
        .catch((err) => console.warn('Ad expiration email warning:', err.message));

      const targetUserId = await resolveUserIdForAd(ad);
      if (targetUserId) {
        createUserNotification({
          userId: targetUserId,
          title: `Campaign ${code} Completed`,
          message: `"${ad.headline}" has finished its scheduled run with ${(ad.impressions_count || 0).toLocaleString()} impressions and ${(ad.clicks_count || 0).toLocaleString()} clicks.`,
          type: 'SPONSOR',
          link: '/dashboard'
        }).catch(() => {});
      }
    }

    return expiredAds.length;
  } catch (error) {
    console.warn('Ad lifecycle automation warning:', error.message);
    return 0;
  }
};

// Idempotent schema guard because server.js runs sequelize.sync({ alter: false })
exports.ensureAdvertisementSchema = async () => {
  try {
    const qi = sequelize.getQueryInterface();
    const cols = await qi.describeTable('advertisements');
    const missingColumns = [
      ['campaign_code', { type: DataTypes.STRING, allowNull: true }],
      ['duration_units', { type: DataTypes.INTEGER, defaultValue: 1 }],
      ['daily_start_hour', { type: DataTypes.INTEGER, allowNull: true }],
      ['daily_end_hour', { type: DataTypes.INTEGER, allowNull: true }],
      ['starts_at', { type: DataTypes.DATE, allowNull: true }],
      ['expires_at', { type: DataTypes.DATE, allowNull: true }]
    ];
    for (const [name, spec] of missingColumns) {
      if (!cols[name]) {
        await qi.addColumn('advertisements', name, spec);
      }
    }
    // Backfill campaign_code for any older records
    const withoutCode = await Advertisement.findAll({ where: { campaign_code: null }, attributes: ['id'] });
    for (const row of withoutCode) {
      await row.update({ campaign_code: formatCampaignCode(row.id) });
    }
  } catch (err) {
    console.warn('Advertisement schema check warning:', err.message);
  }
};

// Public: Canonical advertising plans & exchange rate
exports.getPlans = (req, res) => {
  return res.json({
    success: true,
    exchange_rate: USD_TO_NGN_RATE,
    plans: Object.values(AD_PLANS)
  });
};

// Public: Upload banner image for ad booking
exports.uploadBanner = (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'Please choose a banner image file (JPG, PNG, or WebP).' });
  }
  if (req.file.mimetype && !req.file.mimetype.startsWith('image/')) {
    return res.status(400).json({ success: false, message: 'Only image files (JPG, PNG, WebP) are supported for banners.' });
  }
  let fileUrl = req.file.secure_url || req.file.path;
  if (!fileUrl || !fileUrl.startsWith('http')) {
    const filename = req.file.filename || path.basename(req.file.path || '');
    fileUrl = `${req.protocol}://${req.get('host')}/uploads/${filename}`;
  }
  return res.json({ success: true, file_url: fileUrl, filename: req.file.originalname });
};

// Public: Get live approved and currently active/in-window ads
exports.getActiveAds = async (req, res) => {
  try {
    const { placement } = req.query;
    const where = {
      status: 'APPROVED',
      is_active: true
    };
    if (placement && VALID_PLACEMENTS.includes(placement)) {
      where.placement = placement;
    }

    const ads = await Advertisement.findAll({
      where,
      attributes: [
        'id',
        'campaign_code',
        'business_name',
        'headline',
        'description',
        'banner_image_url',
        'target_url',
        'placement',
        'pricing_tier',
        'duration_units',
        'daily_start_hour',
        'daily_end_hour',
        'starts_at',
        'expires_at',
        'clicks_count',
        'impressions_count'
      ],
      order: [['id', 'DESC']]
    });

    const now = new Date();
    const activeAds = ads.filter((ad) => isCurrentlyWithinSchedule(ad, now));

    return res.json({
      success: true,
      advertisements: activeAds
    });
  } catch (error) {
    console.error('Error fetching active ads:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Public/User: Submit advertisement booking
exports.applyForAd = async (req, res) => {
  try {
    const {
      business_name,
      contact_name,
      contact_email,
      contact_phone,
      headline,
      description,
      banner_image_url,
      target_url,
      placement = 'HERO_BANNER',
      pricing_tier = 'MONTHLY',
      duration_units = 1,
      daily_start_hour = null,
      daily_end_hour = null,
      payment_reference
    } = req.body;

    if (!business_name || !contact_email || !headline || !banner_image_url) {
      return res.status(400).json({
        success: false,
        message: 'Business name, contact email, ad headline, and banner image are required.'
      });
    }

    const safePlacement = VALID_PLACEMENTS.includes(placement) ? placement : 'HERO_BANNER';
    const quote = calculateAdQuote({
      pricingTier: pricing_tier,
      durationUnits: duration_units,
      dailyStartHour: daily_start_hour,
      dailyEndHour: daily_end_hour
    });

    const verifiedPaymentStatus = await verifyAdPaymentSettlement(payment_reference, quote.amountUsd);
    const userId = req.user?.id || extractOptionalUserId(req);

    const ad = await Advertisement.create({
      user_id: userId,
      business_name: String(business_name).trim(),
      contact_name: (contact_name && String(contact_name).trim()) || String(business_name).trim(),
      contact_email: String(contact_email).trim().toLowerCase(),
      contact_phone: contact_phone ? String(contact_phone).trim() : null,
      headline: String(headline).trim(),
      description: description ? String(description).trim() : null,
      banner_image_url: String(banner_image_url).trim(),
      target_url: normalizeTargetUrl(target_url),
      placement: safePlacement,
      pricing_tier: quote.pricingTier,
      duration_units: quote.durationUnits,
      daily_start_hour: quote.dailyStartHour,
      daily_end_hour: quote.dailyEndHour,
      amount_usd: quote.amountUsd,
      payment_status: verifiedPaymentStatus,
      payment_reference: payment_reference || `INVOICE_${Date.now()}`,
      status: 'PENDING_REVIEW',
      is_active: false
    });

    const campaignCode = formatCampaignCode(ad.id);
    await ad.update({ campaign_code: campaignCode });

    emailService.sendAdvertisementConfirmationEmail({
      contactEmail: ad.contact_email,
      contactName: ad.contact_name,
      businessName: ad.business_name,
      headline: ad.headline,
      pricingTier: `${ad.pricing_tier} (${quote.durationUnits} ${quote.plan.unitLabel}${quote.durationUnits > 1 ? 's' : ''}) — Code: ${campaignCode}`,
      amountUsd: ad.amount_usd,
      paymentStatus: ad.payment_status
    }).catch((err) => console.error('Failed sending ad confirmation email:', err.message));

    return res.status(201).json({
      success: true,
      message: 'Advertisement application submitted successfully! Track review and live analytics using your Campaign Code.',
      advertisement: ad
    });
  } catch (error) {
    console.error('Error submitting ad application:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Public: Track campaign review status & analytics by campaign code (e.g. PAS-AD-0001)
exports.trackCampaign = async (req, res) => {
  try {
    const code = String(req.query.code || '').trim().toUpperCase();
    if (!code) {
      return res.status(400).json({ success: false, message: 'Please enter a Campaign Code (e.g. PAS-AD-0001).' });
    }

    let ad = await Advertisement.findOne({ where: { campaign_code: code } });
    if (!ad && /^\d+$/.test(code.replace(/^PAS-AD-/, ''))) {
      ad = await Advertisement.findByPk(Number.parseInt(code.replace(/^PAS-AD-/, ''), 10));
    }

    if (!ad) {
      return res.status(404).json({ success: false, message: `No campaign found with code "${code}".` });
    }

    const impressions = Number(ad.impressions_count || 0);
    const clicks = Number(ad.clicks_count || 0);
    const ctr = impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0;

    return res.json({
      success: true,
      campaign: {
        id: ad.id,
        campaign_code: ad.campaign_code || formatCampaignCode(ad.id),
        business_name: ad.business_name,
        headline: ad.headline,
        placement: ad.placement,
        pricing_tier: ad.pricing_tier,
        duration_units: ad.duration_units || 1,
        daily_start_hour: ad.daily_start_hour,
        daily_end_hour: ad.daily_end_hour,
        amount_usd: ad.amount_usd,
        payment_status: ad.payment_status,
        status: ad.status,
        is_active: ad.is_active,
        currently_serving: ad.status === 'APPROVED' && ad.is_active && isCurrentlyWithinSchedule(ad),
        starts_at: ad.starts_at,
        expires_at: ad.expires_at,
        impressions_count: impressions,
        clicks_count: clicks,
        ctr_percent: ctr,
        admin_notes: ad.admin_notes,
        created_at: ad.created_at
      }
    });
  } catch (error) {
    console.error('Error tracking campaign:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Protected: Get logged-in advertiser's own campaigns for their Dashboard
exports.getMyAds = async (req, res) => {
  try {
    const userId = req.user?.id;
    const userEmail = (req.user?.email || '').trim().toLowerCase();
    const orFilters = [];
    if (userId) orFilters.push({ user_id: userId });
    if (userEmail) orFilters.push({ contact_email: userEmail });

    if (orFilters.length === 0) {
      return res.json({ success: true, campaigns: [] });
    }

    const ads = await Advertisement.findAll({
      where: { [Op.or]: orFilters },
      order: [['id', 'DESC']]
    });

    const campaigns = ads.map((ad) => {
      const impressions = Number(ad.impressions_count || 0);
      const clicks = Number(ad.clicks_count || 0);
      return {
        id: ad.id,
        campaign_code: ad.campaign_code || formatCampaignCode(ad.id),
        business_name: ad.business_name,
        headline: ad.headline,
        placement: ad.placement,
        pricing_tier: ad.pricing_tier,
        duration_units: ad.duration_units || 1,
        daily_start_hour: ad.daily_start_hour,
        daily_end_hour: ad.daily_end_hour,
        amount_usd: ad.amount_usd,
        payment_status: ad.payment_status,
        status: ad.status,
        is_active: ad.is_active,
        currently_serving: ad.status === 'APPROVED' && ad.is_active && isCurrentlyWithinSchedule(ad),
        starts_at: ad.starts_at,
        expires_at: ad.expires_at,
        impressions_count: impressions,
        clicks_count: clicks,
        ctr_percent: impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0,
        admin_notes: ad.admin_notes,
        created_at: ad.created_at
      };
    });

    return res.json({ success: true, campaigns });
  } catch (error) {
    console.error('Error fetching user campaigns:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Public: Track ad click
exports.recordClick = async (req, res) => {
  try {
    const ad = await Advertisement.findByPk(req.params.id);
    if (ad && ad.status === 'APPROVED' && ad.is_active && isCurrentlyWithinSchedule(ad)) {
      await ad.increment('clicks_count');
    }
    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Public/User: Verify & reconcile Paystack payment for an existing campaign
exports.verifyAdPayment = async (req, res) => {
  try {
    const ad = await Advertisement.findByPk(req.params.id);
    if (!ad) {
      return res.status(404).json({ success: false, message: 'Campaign not found.' });
    }
    if (ad.payment_status === 'PAID') {
      return res.json({ success: true, verified: true, payment_status: 'PAID', advertisement: ad });
    }

    const reference = String(req.body?.payment_reference || ad.payment_reference || '').trim();
    const status = await verifyAdPaymentSettlement(reference, ad.amount_usd, ad.id);
    if (status === 'PAID') {
      await ad.update({ payment_status: 'PAID', payment_reference: reference });
      return res.json({
        success: true,
        verified: true,
        payment_status: 'PAID',
        message: 'Payment verified and recorded.',
        advertisement: ad
      });
    }

    return res.status(400).json({
      success: false,
      verified: false,
      payment_status: ad.payment_status,
      message: 'Payment has not settled yet. Please complete Paystack checkout or wait for webhook confirmation.'
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Public: Track ad impression
exports.recordImpression = async (req, res) => {
  try {
    const ad = await Advertisement.findByPk(req.params.id);
    if (ad && ad.status === 'APPROVED' && ad.is_active && isCurrentlyWithinSchedule(ad)) {
      await ad.increment('impressions_count');
    }
    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Admin: Get all ads (runs automated expiration sweep first; priority tiers first among pending)
exports.getAllAdsAdmin = async (req, res) => {
  try {
    await exports.runAdLifecycleAutomation();

    const { status } = req.query;
    const where = {};
    if (status) {
      where.status = status;
    }

    const ads = await Advertisement.findAll({
      where,
      order: [['id', 'DESC']]
    });

    const now = new Date();
    const priorityRank = (ad) => {
      if (ad.status === 'PENDING_REVIEW' && (ad.pricing_tier === 'YEARLY' || ad.pricing_tier === 'MONTHLY')) {
        return 0;
      }
      if (ad.status === 'PENDING_REVIEW') return 1;
      return 2;
    };
    const sortedAds = [...ads]
      .sort((a, b) => {
        const pDiff = priorityRank(a) - priorityRank(b);
        return pDiff !== 0 ? pDiff : b.id - a.id;
      })
      .map((ad) => {
        const json = ad.toJSON ? ad.toJSON() : { ...ad };
        json.currently_serving = json.status === 'APPROVED' && json.is_active && isCurrentlyWithinSchedule(json, now);
        json.is_expired = Boolean(json.status === 'APPROVED' && json.expires_at && new Date(json.expires_at) <= now);
        return json;
      });

    const [pendingCount, approvedCount, rejectedCount] = await Promise.all([
      Advertisement.count({ where: { status: 'PENDING_REVIEW' } }),
      Advertisement.count({ where: { status: 'APPROVED' } }),
      Advertisement.count({ where: { status: 'REJECTED' } })
    ]);

    return res.json({
      success: true,
      advertisements: sortedAds,
      counts: {
        pending: pendingCount,
        approved: approvedCount,
        rejected: rejectedCount,
        total: ads.length
      }
    });
  } catch (error) {
    console.error('Error fetching admin ads:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Admin: Accept / Approve Ad -> Sets real active window and publishes immediately
exports.approveAdAdmin = async (req, res) => {
  try {
    const { id } = req.params;
    const { admin_notes, placement, mark_paid } = req.body;

    const ad = await Advertisement.findByPk(id);
    if (!ad) {
      return res.status(404).json({ success: false, message: 'Advertisement not found.' });
    }

    const quote = calculateAdQuote({
      pricingTier: ad.pricing_tier,
      durationUnits: ad.duration_units || 1,
      dailyStartHour: ad.daily_start_hour,
      dailyEndHour: ad.daily_end_hour
    });
    const { startsAt, expiresAt } = computeScheduleWindow(quote);

    const campaignCode = ad.campaign_code || formatCampaignCode(ad.id);
    await ad.update({
      status: 'APPROVED',
      is_active: true,
      placement: placement && VALID_PLACEMENTS.includes(placement) ? placement : ad.placement,
      starts_at: startsAt,
      expires_at: expiresAt,
      payment_status: mark_paid ? 'PAID' : ad.payment_status,
      campaign_code: campaignCode,
      admin_notes: admin_notes || 'Approved for continental display.'
    });

    const windowNote =
      ad.pricing_tier === 'HOURLY' && ad.daily_start_hour !== null && ad.daily_end_hour !== null
        ? `scheduled for ${String(ad.daily_start_hour).padStart(2, '0')}:00–${String(ad.daily_end_hour).padStart(2, '0')} UTC on ${startsAt.toISOString().split('T')[0]}`
        : `live until ${expiresAt.toISOString().split('T')[0]}`;

    emailService
      .sendAdvertisementApprovedEmail({
        contactEmail: ad.contact_email,
        contactName: ad.contact_name,
        businessName: ad.business_name,
        headline: ad.headline,
        campaignCode,
        placement: ad.placement,
        pricingTier: ad.pricing_tier,
        startsAt,
        expiresAt,
        dailyStartHour: ad.daily_start_hour,
        dailyEndHour: ad.daily_end_hour
      })
      .catch((err) => console.warn('Ad approval email warning:', err.message));

    resolveUserIdForAd(ad)
      .then((targetUserId) => {
        if (!targetUserId) return null;
        return createUserNotification({
          userId: targetUserId,
          title: `Campaign ${campaignCode} Approved`,
          message: `Your advertisement "${ad.headline}" has been approved and is ${windowNote}.`,
          type: 'SPONSOR',
          link: '/dashboard'
        });
      })
      .catch(() => {});

    return res.json({
      success: true,
      message: `Advertisement for "${ad.business_name}" approved and ${windowNote}.`,
      advertisement: ad
    });
  } catch (error) {
    console.error('Error approving ad:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Admin: Reject Ad
exports.rejectAdAdmin = async (req, res) => {
  try {
    const { id } = req.params;
    const { admin_notes } = req.body;

    const ad = await Advertisement.findByPk(id);
    if (!ad) {
      return res.status(404).json({ success: false, message: 'Advertisement not found.' });
    }

    const notes = admin_notes || 'Does not meet current academic advertising standards.';
    await ad.update({
      status: 'REJECTED',
      is_active: false,
      admin_notes: notes
    });

    const campaignCode = ad.campaign_code || formatCampaignCode(ad.id);
    emailService
      .sendAdvertisementRejectedEmail({
        contactEmail: ad.contact_email,
        contactName: ad.contact_name,
        businessName: ad.business_name,
        headline: ad.headline,
        campaignCode,
        adminNotes: notes
      })
      .catch((err) => console.warn('Ad rejection email warning:', err.message));

    resolveUserIdForAd(ad)
      .then((targetUserId) => {
        if (!targetUserId) return null;
        return createUserNotification({
          userId: targetUserId,
          title: `Campaign ${campaignCode} Update`,
          message: `Your advertisement "${ad.headline}" was not approved. Reason: ${notes}`,
          type: 'SPONSOR',
          link: '/dashboard'
        });
      })
      .catch(() => {});

    return res.json({
      success: true,
      message: `Advertisement for "${ad.business_name}" rejected.`,
      advertisement: ad
    });
  } catch (error) {
    console.error('Error rejecting ad:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Admin: Toggle active status (Pause / Resume)
exports.toggleAdStatusAdmin = async (req, res) => {
  try {
    const { id } = req.params;
    const ad = await Advertisement.findByPk(id);
    if (!ad) {
      return res.status(404).json({ success: false, message: 'Advertisement not found.' });
    }

    const nextState = !ad.is_active;
    await ad.update({ is_active: nextState });

    return res.json({
      success: true,
      message: `Advertisement ${nextState ? 'resumed' : 'paused'}.`,
      advertisement: ad
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Admin: Delete ad
exports.deleteAdAdmin = async (req, res) => {
  try {
    const { id } = req.params;
    const ad = await Advertisement.findByPk(id);
    if (!ad) {
      return res.status(404).json({ success: false, message: 'Advertisement not found.' });
    }

    await ad.destroy();
    return res.json({
      success: true,
      message: 'Advertisement deleted successfully.'
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Admin: Create ad directly
exports.createAdAdmin = async (req, res) => {
  try {
    const {
      business_name,
      contact_name,
      contact_email,
      headline,
      description,
      banner_image_url,
      target_url,
      placement = 'HERO_BANNER',
      pricing_tier = 'MONTHLY',
      duration_units = 1,
      daily_start_hour = null,
      daily_end_hour = null,
      is_active = true
    } = req.body;

    const quote = calculateAdQuote({
      pricingTier: pricing_tier,
      durationUnits: duration_units,
      dailyStartHour: daily_start_hour,
      dailyEndHour: daily_end_hour
    });
    const { startsAt, expiresAt } = computeScheduleWindow(quote);

    const ad = await Advertisement.create({
      business_name,
      contact_name: contact_name || business_name,
      contact_email: contact_email || 'support@panafricanscholars.com',
      headline,
      description,
      banner_image_url,
      target_url,
      placement: VALID_PLACEMENTS.includes(placement) ? placement : 'HERO_BANNER',
      pricing_tier: quote.pricingTier,
      duration_units: quote.durationUnits,
      daily_start_hour: quote.dailyStartHour,
      daily_end_hour: quote.dailyEndHour,
      starts_at: startsAt,
      expires_at: expiresAt,
      amount_usd: quote.amountUsd,
      payment_status: 'PAID',
      status: 'APPROVED',
      is_active: is_active !== undefined ? is_active : true
    });

    await ad.update({ campaign_code: formatCampaignCode(ad.id) });

    return res.status(201).json({
      success: true,
      message: 'Advertisement created and published successfully.',
      advertisement: ad
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
