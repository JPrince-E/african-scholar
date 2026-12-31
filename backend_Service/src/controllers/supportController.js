const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { Op } = require('sequelize');
const {
  sequelize,
  User,
  ScholarProfile,
  AwardApplication,
  Award,
  Advertisement,
  RefereeEndorsement
} = require('../models');
const emailService = require('../services/emailService');
const { getJwtSecret } = require('../config/jwt');
const { normalizeEmailForDedup, normalizePhone } = require('../utils/identityGuard');
const { parsePermissions } = require('../middlewares/roleMiddleware');
const { clearDirectoryCache } = require('./profileController');
const { verifyPaystackReference } = require('./paymentController');
const { ensureInquiriesTable } = require('../utils/inquiriesStore');

const SUPPORT_TARGET_ROLES = ['SCHOLAR', 'PARTNER'];

async function findSupportTargetUser(userId, res, includeProfile = false) {
  const user = await User.findByPk(userId, {
    include: includeProfile ? [{ model: ScholarProfile, as: 'profile' }] : []
  });
  if (!user) {
    res.status(404).json({ success: false, message: 'User not found.' });
    return null;
  }
  if (!SUPPORT_TARGET_ROLES.includes(user.role)) {
    res.status(403).json({
      success: false,
      message: 'Admin and staff accounts cannot be accessed or modified from User Support.'
    });
    return null;
  }
  return user;
}

let auditTableReady = false;

async function ensureAuditTable() {
  if (auditTableReady) return;
  const dialect = sequelize.getDialect();
  if (dialect === 'postgres') {
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS admin_audit_logs (
        id SERIAL PRIMARY KEY,
        admin_id INTEGER NOT NULL,
        admin_email VARCHAR(255) NOT NULL,
        action VARCHAR(100) NOT NULL,
        target_user_id INTEGER,
        target_email VARCHAR(255),
        details TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);
  } else {
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS admin_audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        admin_id INTEGER NOT NULL,
        admin_email VARCHAR(255) NOT NULL,
        action VARCHAR(100) NOT NULL,
        target_user_id INTEGER,
        target_email VARCHAR(255),
        details TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
  }
  auditTableReady = true;
}

async function logAudit({ admin, action, targetUserId = null, targetEmail = null, details = '' }) {
  try {
    await ensureAuditTable();
    await sequelize.query(
      `INSERT INTO admin_audit_logs (admin_id, admin_email, action, target_user_id, target_email, details)
       VALUES (:admin_id, :admin_email, :action, :target_user_id, :target_email, :details)`,
      {
        replacements: {
          admin_id: admin.id,
          admin_email: admin.email,
          action,
          target_user_id: targetUserId,
          target_email: targetEmail,
          details: typeof details === 'string' ? details : JSON.stringify(details)
        }
      }
    );
  } catch (err) {
    console.warn('Audit log write warning:', err.message);
  }
}

exports.searchUsers = async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const verified = req.query.verified;
    const role = req.query.role;

    const where = {
      role: role && SUPPORT_TARGET_ROLES.includes(role) ? role : { [Op.in]: SUPPORT_TARGET_ROLES }
    };
    if (verified === 'true') where.is_verified = true;
    if (verified === 'false') where.is_verified = false;

    if (q) {
      const likeTerm = `%${q}%`;
      where[Op.or] = [
        sequelize.where(sequelize.fn('LOWER', sequelize.col('User.email')), { [Op.like]: likeTerm }),
        sequelize.where(sequelize.fn('LOWER', sequelize.col('profile.first_name')), { [Op.like]: likeTerm }),
        sequelize.where(sequelize.fn('LOWER', sequelize.col('profile.surname')), { [Op.like]: likeTerm }),
        sequelize.where(sequelize.fn('LOWER', sequelize.col('profile.university_name')), { [Op.like]: likeTerm }),
        sequelize.where(sequelize.fn('LOWER', sequelize.col('profile.country')), { [Op.like]: likeTerm }),
        sequelize.where(sequelize.fn('LOWER', sequelize.col('profile.phone')), { [Op.like]: likeTerm })
      ];
    }

    const users = await User.findAll({
      where,
      attributes: ['id', 'email', 'role', 'is_verified', 'pending_email', 'created_at', 'token_version'],
      include: [
        {
          model: ScholarProfile,
          as: 'profile',
          required: false,
          attributes: [
            'id',
            'title',
            'first_name',
            'surname',
            'university_name',
            'country',
            'residence_country',
            'discipline',
            'phone',
            'secondary_email',
            'trial_expires_at'
          ]
        }
      ],
      order: [['id', 'DESC']],
      limit: 60,
      subQuery: false
    });

    return res.json({
      success: true,
      users
    });
  } catch (error) {
    console.error('Support searchUsers error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.resendVerification = async (req, res) => {
  try {
    const user = await findSupportTargetUser(req.params.id, res, true);
    if (!user) return;
    if (user.is_verified) {
      return res.status(400).json({ success: false, message: 'User email is already verified.' });
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    await user.update({
      email_verification_token_hash: tokenHash,
      email_verification_expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000)
    });

    const name = user.profile ? `${user.profile.first_name} ${user.profile.surname}` : user.email.split('@')[0];
    await emailService.sendVerificationEmail({ email: user.email, name, token: rawToken });

    await logAudit({
      admin: req.user,
      action: 'RESEND_VERIFICATION',
      targetUserId: user.id,
      targetEmail: user.email,
      details: 'Support resent verification link'
    });

    return res.json({ success: true, message: `Verification email resent to ${user.email}.` });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.manualVerifyEmail = async (req, res) => {
  try {
    const user = await findSupportTargetUser(req.params.id, res, false);
    if (!user) return;

    await user.update({
      is_verified: true,
      email_verification_token_hash: null,
      email_verification_expires_at: null
    });

    await logAudit({
      admin: req.user,
      action: 'MANUAL_VERIFY_EMAIL',
      targetUserId: user.id,
      targetEmail: user.email,
      details: req.body?.reason || 'Verified by support team'
    });

    return res.json({ success: true, message: `${user.email} is now marked verified.` });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateUserEmail = async (req, res) => {
  try {
    const cleanNew = typeof req.body?.newEmail === 'string' ? req.body.newEmail.trim().toLowerCase() : '';
    const sendVerify = req.body?.sendVerification !== false;
    if (!cleanNew || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanNew)) {
      return res.status(400).json({ success: false, message: 'Valid new email address is required.' });
    }

    const user = await findSupportTargetUser(req.params.id, res, true);
    if (!user) return;

    const dedupNew = normalizeEmailForDedup(cleanNew);
    const conflict = await User.findOne({
      where: {
        id: { [Op.ne]: user.id },
        [Op.or]: [
          sequelize.where(sequelize.fn('LOWER', sequelize.col('User.email')), cleanNew),
          { normalized_email: dedupNew }
        ]
      },
      attributes: ['id']
    });
    if (conflict) {
      return res.status(409).json({ success: false, message: 'That email address is already in use by another account.' });
    }

    const oldEmail = user.email;
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    await sequelize.transaction(async (t) => {
      await user.update({
        email: cleanNew,
        normalized_email: dedupNew,
        is_verified: sendVerify ? false : user.is_verified,
        email_verification_token_hash: sendVerify ? tokenHash : null,
        email_verification_expires_at: sendVerify ? new Date(Date.now() + 24 * 60 * 60 * 1000) : null,
        token_version: (user.token_version || 0) + 1
      }, { transaction: t });

      if (user.profile) {
        await ScholarProfile.update(
          { official_email: cleanNew },
          { where: { user_id: user.id }, transaction: t }
        );
      }
    });

    if (sendVerify) {
      const name = user.profile ? `${user.profile.first_name} ${user.profile.surname}` : cleanNew.split('@')[0];
      emailService.sendVerificationEmail({ email: cleanNew, name, token: rawToken }).catch(() => {});
    }

    await logAudit({
      admin: req.user,
      action: 'UPDATE_USER_EMAIL',
      targetUserId: user.id,
      targetEmail: cleanNew,
      details: `Changed email from ${oldEmail} to ${cleanNew}`
    });

    return res.json({
      success: true,
      message: sendVerify
        ? `Email updated to ${cleanNew} and verification link sent.`
        : `Email updated to ${cleanNew}.`
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.sendPasswordReset = async (req, res) => {
  try {
    const user = await findSupportTargetUser(req.params.id, res, true);
    if (!user) return;

    const resetSecret = `${getJwtSecret()}:reset:${user.password_hash.slice(0, 12)}`;
    const resetToken = jwt.sign({ id: user.id, purpose: 'password_reset' }, resetSecret, { expiresIn: '1h' });
    const baseUrl = (process.env.CANONICAL_SITE_URL || process.env.USER_CLIENT_URL || 'https://www.panafricanscholars.com').replace(/\/+$/, '');
    const resetUrl = `${baseUrl}/?reset_token=${encodeURIComponent(resetToken)}`;

    const name = user.profile ? `${user.profile.first_name} ${user.profile.surname}` : user.email.split('@')[0];
    await emailService.sendPasswordResetEmail({ email: user.email, name, resetUrl });

    await logAudit({
      admin: req.user,
      action: 'SEND_PASSWORD_RESET',
      targetUserId: user.id,
      targetEmail: user.email,
      details: 'Support triggered password reset link'
    });

    return res.json({ success: true, message: `Password reset email sent to ${user.email}.` });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.revokeUserSessions = async (req, res) => {
  try {
    const user = await findSupportTargetUser(req.params.id, res, false);
    if (!user) return;
    await user.update({ token_version: (user.token_version || 0) + 1 });

    await logAudit({
      admin: req.user,
      action: 'REVOKE_SESSIONS',
      targetUserId: user.id,
      targetEmail: user.email,
      details: 'Support signed out all active user sessions'
    });

    return res.json({ success: true, message: `All active sessions revoked for ${user.email}.` });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateUserProfile = async (req, res) => {
  try {
    const user = await findSupportTargetUser(req.params.id, res, true);
    if (!user) return;
    if (!user.profile) {
      return res.status(404).json({ success: false, message: 'Scholar profile not found.' });
    }

    const allowed = ['title', 'first_name', 'surname', 'university_name', 'country', 'residence_country', 'discipline', 'phone'];
    const updates = {};
    for (const k of allowed) {
      if (req.body[k] !== undefined) {
        updates[k] = k === 'phone' && req.body[k] ? (normalizePhone(req.body[k]) || String(req.body[k]).trim()) : String(req.body[k]).trim();
      }
    }

    await user.profile.update(updates);
    clearDirectoryCache();

    await logAudit({
      admin: req.user,
      action: 'SUPPORT_UPDATE_PROFILE',
      targetUserId: user.id,
      targetEmail: user.email,
      details: updates
    });

    return res.json({ success: true, message: 'Scholar profile updated.', profile: user.profile });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.getUserPaymentsAndApps = async (req, res) => {
  try {
    const user = await findSupportTargetUser(req.params.id, res, false);
    if (!user) return;
    const userId = user.id;
    const [applications, advertisements] = await Promise.all([
      AwardApplication.findAll({
        where: { user_id: userId },
        include: [{ model: Award, as: 'award', attributes: ['id', 'title', 'tier'] }],
        order: [['id', 'DESC']]
      }),
      Advertisement.findAll({
        where: { user_id: userId },
        order: [['id', 'DESC']]
      })
    ]);

    return res.json({ success: true, applications, advertisements });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.getAuditLogs = async (req, res) => {
  try {
    await ensureAuditTable();
    const [rows] = await sequelize.query(
      `SELECT * FROM admin_audit_logs ORDER BY id DESC LIMIT 100`
    );
    return res.json({ success: true, logs: rows });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.listInquiries = async (req, res) => {
  try {
    await ensureInquiriesTable();
    const status = req.query.status;
    const type = req.query.type;
    const clauses = [];
    const replacements = {};
    if (status && status !== 'ALL') {
      clauses.push('status = :status');
      replacements.status = status;
    }
    if (type && type !== 'ALL') {
      clauses.push('type = :type');
      replacements.type = type;
    }
    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const [rows] = await sequelize.query(
      `SELECT * FROM inquiries ${whereSql} ORDER BY id DESC LIMIT 200`,
      { replacements }
    );
    return res.json({ success: true, inquiries: rows });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateInquiry = async (req, res) => {
  try {
    await ensureInquiriesTable();
    const { id } = req.params;
    const { status, admin_notes } = req.body;
    const validStatuses = ['NEW', 'CONTACTED', 'RESOLVED'];
    if (status && !validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid inquiry status.' });
    }

    const [existing] = await sequelize.query(`SELECT * FROM inquiries WHERE id = :id LIMIT 1`, { replacements: { id } });
    if (!existing.length) {
      return res.status(404).json({ success: false, message: 'Inquiry not found.' });
    }
    const current = existing[0];
    await sequelize.query(
      `UPDATE inquiries SET status = :status, admin_notes = :admin_notes, updated_at = CURRENT_TIMESTAMP WHERE id = :id`,
      {
        replacements: {
          id,
          status: status || current.status,
          admin_notes: admin_notes !== undefined ? String(admin_notes) : current.admin_notes
        }
      }
    );

    await logAudit({
      admin: req.user,
      action: 'UPDATE_INQUIRY',
      targetEmail: current.email,
      details: { id, status: status || current.status }
    });

    const [updated] = await sequelize.query(`SELECT * FROM inquiries WHERE id = :id LIMIT 1`, { replacements: { id } });
    return res.json({ success: true, message: 'Inquiry updated.', inquiry: updated[0] });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.replyToInquiry = async (req, res) => {
  try {
    await ensureInquiriesTable();
    const { id } = req.params;
    const { subject, message, markResolved } = req.body;
    if (!message || !String(message).trim()) {
      return res.status(400).json({ success: false, message: 'Reply message is required.' });
    }

    const [rows] = await sequelize.query(`SELECT * FROM inquiries WHERE id = :id LIMIT 1`, { replacements: { id } });
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Inquiry not found.' });
    }
    const inq = rows[0];

    await emailService.sendNotificationEmail({
      to: inq.email,
      name: inq.name,
      title: subject && String(subject).trim() ? String(subject).trim() : `Re: ${inq.subject || 'Your Pan-African Scholars Inquiry'}`,
      message: String(message).trim(),
      link: '/'
    });

    const nextStatus = markResolved ? 'RESOLVED' : 'CONTACTED';
    const noteLine = `[${new Date().toISOString()} by ${req.user.email}]: ${String(message).trim().slice(0, 300)}`;
    const nextNotes = inq.admin_notes ? `${inq.admin_notes}\n${noteLine}` : noteLine;

    await sequelize.query(
      `UPDATE inquiries SET status = :status, admin_notes = :admin_notes, updated_at = CURRENT_TIMESTAMP WHERE id = :id`,
      { replacements: { id, status: nextStatus, admin_notes: nextNotes } }
    );

    await logAudit({
      admin: req.user,
      action: 'REPLY_INQUIRY',
      targetEmail: inq.email,
      details: { id, nextStatus }
    });

    const [updated] = await sequelize.query(`SELECT * FROM inquiries WHERE id = :id LIMIT 1`, { replacements: { id } });
    return res.json({ success: true, message: `Reply sent to ${inq.email}.`, inquiry: updated[0] });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.replaceOrAddReferee = async (req, res) => {
  try {
    const { refereeName, refereeEmail, refereeInstitution, refereeTitle } = req.body;
    const cleanEmail = typeof refereeEmail === 'string' ? refereeEmail.trim().toLowerCase() : '';
    if (!refereeName || !cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ success: false, message: 'Valid referee name and email are required.' });
    }

    const application = await AwardApplication.findByPk(req.params.appId, {
      include: [
        { model: User, as: 'applicant', include: [{ model: ScholarProfile, as: 'profile' }] },
        { model: Award, as: 'award' }
      ]
    });
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found.' });
    }

    const existing = await RefereeEndorsement.findOne({
      where: { application_id: application.id, referee_email: cleanEmail }
    });
    if (existing) {
      return res.status(409).json({ success: false, message: 'This referee is already invited for this nomination.' });
    }

    const token = crypto.randomBytes(24).toString('hex');
    const endorsement = await RefereeEndorsement.create({
      application_id: application.id,
      scholar_user_id: application.user_id,
      referee_name: refereeName.trim(),
      referee_email: cleanEmail,
      referee_institution: refereeInstitution ? refereeInstitution.trim() : null,
      referee_title: refereeTitle ? refereeTitle.trim() : 'Academic Referee',
      token,
      status: 'INVITED'
    });

    const p = application.applicant?.profile;
    const candidateName = p ? `${p.title || ''} ${p.first_name} ${p.surname}`.trim() : application.applicant?.email;
    const candidateInstitution = p?.university_name || 'African Academic Institution';
    const awardTitle = application.award?.title || 'Pan-African Scholars Award';
    const baseUrl = (process.env.CANONICAL_SITE_URL || process.env.USER_CLIENT_URL || 'https://www.panafricanscholars.com').replace(/\/+$/, '');
    const endorsementUrl = `${baseUrl}/endorse/${token}`;

    await emailService.sendRefereeInvitationEmail({
      refereeEmail: cleanEmail,
      refereeName: refereeName.trim(),
      candidateName,
      candidateInstitution,
      awardTitle,
      endorsementUrl
    });

    await logAudit({
      admin: req.user,
      action: 'REPLACE_ADD_REFEREE',
      targetUserId: application.user_id,
      targetEmail: cleanEmail,
      details: `Added/invited referee ${cleanEmail} for application #${application.id}`
    });

    return res.status(201).json({
      success: true,
      message: `Referee invitation sent to ${cleanEmail}.`,
      endorsement
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.resendRefereeInvite = async (req, res) => {
  try {
    const application = await AwardApplication.findByPk(req.params.appId, {
      include: [
        { model: User, as: 'applicant', include: [{ model: ScholarProfile, as: 'profile' }] },
        { model: Award, as: 'award' },
        { model: RefereeEndorsement, as: 'referees' }
      ]
    });
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found.' });
    }

    const pendingRefs = (application.referees || []).filter((r) => r.status !== 'SUBMITTED');
    if (pendingRefs.length === 0) {
      return res.status(400).json({ success: false, message: 'No pending referee invitations to resend for this nomination.' });
    }

    const p = application.applicant?.profile;
    const candidateName = p ? `${p.title || ''} ${p.first_name} ${p.surname}`.trim() : application.applicant?.email;
    const candidateInstitution = p?.university_name || 'African Academic Institution';
    const awardTitle = application.award?.title || 'Pan-African Scholars Award';
    const baseUrl = (process.env.CANONICAL_SITE_URL || process.env.USER_CLIENT_URL || 'https://www.panafricanscholars.com').replace(/\/+$/, '');

    for (const ref of pendingRefs) {
      const endorsementUrl = `${baseUrl}/endorse/${ref.token}`;
      await emailService.sendRefereeInvitationEmail({
        refereeEmail: ref.referee_email,
        refereeName: ref.referee_name,
        candidateName,
        candidateInstitution,
        awardTitle,
        endorsementUrl
      });
    }

    await logAudit({
      admin: req.user,
      action: 'RESEND_REFEREE_INVITE',
      targetUserId: application.user_id,
      targetEmail: application.applicant?.email,
      details: `Resent ${pendingRefs.length} referee invite(s) for application #${application.id}`
    });

    return res.json({
      success: true,
      message: `Resent ${pendingRefs.length} pending referee invitation(s).`
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.reverifyPayment = async (req, res) => {
  try {
    const { type, id, reference } = req.body;
    if (!type || !id || !reference) {
      return res.status(400).json({ success: false, message: 'type (AWARD or AD), id, and reference are required.' });
    }

    if (type === 'AWARD') {
      const app = await AwardApplication.findByPk(id);
      if (!app) return res.status(404).json({ success: false, message: 'Application not found.' });
      const verification = await verifyPaystackReference(reference, {
        expectedAmountUsd: 1.0,
        expectedPurpose: 'AWARD_APP'
      });
      if (!verification.verified) {
        return res.status(400).json({ success: false, message: verification.message || 'Paystack verification failed.' });
      }
      await app.update({ payment_status: 'PAID', payment_reference: reference });
      await logAudit({
        admin: req.user,
        action: 'REVERIFY_AWARD_PAYMENT',
        targetUserId: app.user_id,
        details: { applicationId: app.id, reference }
      });
      return res.json({ success: true, message: `Award application #${app.id} payment verified & marked PAID.` });
    }

    if (type === 'AD') {
      const ad = await Advertisement.findByPk(id);
      if (!ad) return res.status(404).json({ success: false, message: 'Advertisement not found.' });
      const verification = await verifyPaystackReference(reference, {
        expectedAmountUsd: Number(ad.total_amount_usd || 0),
        expectedPurpose: 'AD_BOOKING'
      });
      if (!verification.verified) {
        return res.status(400).json({ success: false, message: verification.message || 'Paystack verification failed.' });
      }
      await ad.update({ payment_status: 'PAID', payment_reference: reference });
      await logAudit({
        admin: req.user,
        action: 'REVERIFY_AD_PAYMENT',
        targetUserId: ad.user_id,
        details: { adId: ad.id, reference }
      });
      return res.json({ success: true, message: `Ad campaign #${ad.id} payment verified & marked PAID.` });
    }

    return res.status(400).json({ success: false, message: 'Invalid payment type. Use AWARD or AD.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Super Admin Team & Role Delegation
exports.listAdmins = async (req, res) => {
  try {
    const admins = await User.findAll({
      where: { role: { [Op.in]: ['SUPER_ADMIN', 'REVIEWER', 'SUPPORT', 'AD_MANAGER'] } },
      attributes: ['id', 'email', 'role', 'admin_permissions', 'is_verified', 'created_at'],
      order: [['id', 'ASC']]
    });

    return res.json({
      success: true,
      admins: admins.map((a) => ({
        id: a.id,
        email: a.email,
        role: a.role,
        admin_permissions: parsePermissions(a.admin_permissions),
        is_verified: a.is_verified,
        created_at: a.created_at
      }))
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.createOrAssignAdmin = async (req, res) => {
  try {
    const cleanEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const role = String(req.body?.role || 'SUPPORT').toUpperCase();
    const password = req.body?.password;
    const permissions = req.body?.admin_permissions && typeof req.body.admin_permissions === 'object'
      ? req.body.admin_permissions
      : {};

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ success: false, message: 'Valid admin email is required.' });
    }
    if (!['SUPER_ADMIN', 'REVIEWER', 'SUPPORT', 'AD_MANAGER'].includes(role)) {
      return res.status(400).json({ success: false, message: 'Invalid admin role.' });
    }

    let user = await User.findOne({
      where: sequelize.where(sequelize.fn('LOWER', sequelize.col('User.email')), cleanEmail)
    });

    if (user) {
      if (user.id === req.user.id && role !== 'SUPER_ADMIN') {
        return res.status(400).json({ success: false, message: 'You cannot demote your own Super Admin role.' });
      }
      await user.update({
        role,
        admin_permissions: JSON.stringify(permissions),
        is_verified: true
      });
    } else {
      if (!password || String(password).length < 6) {
        return res.status(400).json({ success: false, message: 'Password (min 6 chars) is required for new admin accounts.' });
      }
      const salt = await bcrypt.genSalt(10);
      const password_hash = await bcrypt.hash(password, salt);
      user = await User.create({
        email: cleanEmail,
        normalized_email: normalizeEmailForDedup(cleanEmail),
        password_hash,
        role,
        admin_permissions: JSON.stringify(permissions),
        is_verified: true,
        avatar_url: '/default-avatar.svg',
        token_version: 0
      });
    }

    await logAudit({
      admin: req.user,
      action: 'ASSIGN_ADMIN_ROLE',
      targetUserId: user.id,
      targetEmail: user.email,
      details: { role, permissions }
    });

    return res.status(201).json({
      success: true,
      message: `${user.email} assigned role ${role}.`,
      admin: {
        id: user.id,
        email: user.email,
        role: user.role,
        admin_permissions: permissions
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateAdminRole = async (req, res) => {
  try {
    const targetId = Number(req.params.id);
    if (targetId === req.user.id && req.body?.role && req.body.role !== 'SUPER_ADMIN') {
      return res.status(400).json({ success: false, message: 'You cannot demote your own Super Admin account.' });
    }

    const user = await User.findByPk(targetId);
    if (!user) return res.status(404).json({ success: false, message: 'Admin user not found.' });

    const nextRole = req.body?.role ? String(req.body.role).toUpperCase() : user.role;
    if (!['SUPER_ADMIN', 'REVIEWER', 'SUPPORT', 'AD_MANAGER'].includes(nextRole)) {
      return res.status(400).json({ success: false, message: 'Invalid admin role.' });
    }

    const nextPerms = req.body?.admin_permissions && typeof req.body.admin_permissions === 'object'
      ? req.body.admin_permissions
      : parsePermissions(user.admin_permissions);

    await user.update({
      role: nextRole,
      admin_permissions: JSON.stringify(nextPerms),
      token_version: (user.token_version || 0) + 1
    });

    await logAudit({
      admin: req.user,
      action: 'UPDATE_ADMIN_ROLE',
      targetUserId: user.id,
      targetEmail: user.email,
      details: { role: nextRole, permissions: nextPerms }
    });

    return res.json({
      success: true,
      message: `Updated ${user.email} (${nextRole}).`,
      admin: {
        id: user.id,
        email: user.email,
        role: user.role,
        admin_permissions: nextPerms
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.removeAdminRole = async (req, res) => {
  try {
    const targetId = Number(req.params.id);
    if (targetId === req.user.id) {
      return res.status(400).json({ success: false, message: 'You cannot remove your own Super Admin role.' });
    }

    const user = await User.findByPk(targetId);
    if (!user) return res.status(404).json({ success: false, message: 'Admin user not found.' });

    await user.update({
      role: 'SCHOLAR',
      admin_permissions: null,
      token_version: (user.token_version || 0) + 1
    });

    await logAudit({
      admin: req.user,
      action: 'REMOVE_ADMIN_ROLE',
      targetUserId: user.id,
      targetEmail: user.email,
      details: 'Reverted admin privileges back to SCHOLAR'
    });

    return res.json({ success: true, message: `Admin privileges removed for ${user.email}.` });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
