const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { Op } = require('sequelize');
const { sequelize, User, ScholarProfile } = require('../models');
const emailService = require('../services/emailService');
const { getJwtSecret } = require('../config/jwt');
const { formatProfile, clearDirectoryCache } = require('./profileController');
const {
  normalizeEmailForDedup,
  normalizePhone,
  hasRedeemedTrial,
  recordTrialRedemption
} = require('../utils/identityGuard');
const {
  getSafeUserAvatarAttr,
  isDataImageAvatar,
  resolveAvatarUrl,
  sendStoredAvatarResponse
} = require('../utils/avatar');

const VALID_TITLES = ['Dr', 'Associate Prof', 'Full Prof'];
const VALID_DEGREES = ['PhD', 'DSc'];
const VALID_GENDERS = ['Male', 'Female'];
const VALID_MARITAL = ['Single', 'Married'];

const generateToken = (user) => {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, tv: user.token_version ?? 0 },
    getJwtSecret(),
    { expiresIn: '30d' }
  );
};

exports.register = async (req, res) => {
  try {
    const {
      email,
      password,
      role,
      account_type,
      organization_name,
      title,
      highest_degree,
      first_name,
      initials,
      surname,
      gender,
      marital_status,
      phone,
      nationality,
      residence_country,
      country,
      city,
      university_name,
      discipline
    } = req.body;

    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

    if (!cleanEmail || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
    }

    const existing = await User.findOne({
      where: sequelize.where(sequelize.fn('LOWER', sequelize.col('User.email')), cleanEmail)
    });
    if (existing) {
      return res.status(400).json({ success: false, message: 'User with this email already exists.' });
    }

    // Detect email +alias / Gmail dot-trick duplicates (O(1) indexed lookup first, then legacy fallback)
    const dedupEmail = normalizeEmailForDedup(cleanEmail);
    const normalizedMatch = await User.findOne({
      where: { normalized_email: dedupEmail },
      attributes: ['id']
    });
    if (normalizedMatch) {
      return res.status(409).json({
        success: false,
        message: 'An account using an alias of this email address already exists. Please sign in instead.'
      });
    }
    const domain = cleanEmail.split('@')[1] || '';
    if (domain) {
      const domainSuffix = domain === 'gmail.com' ? '%@gmail.com' : `%@${domain}`;
      const sameDomainUsers = await User.findAll({
        where: { email: { [Op.iLike]: domainSuffix }, normalized_email: null },
        attributes: ['id', 'email'],
        limit: 500
      });
      if (sameDomainUsers.some((u) => normalizeEmailForDedup(u.email) === dedupEmail)) {
        return res.status(409).json({
          success: false,
          message: 'An account using an alias of this email address already exists. Please sign in instead.'
        });
      }
    }

    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);

    // Allow public self-registration as SCHOLAR (default) or PARTNER (advertisers/sponsors)
    const requestedType = String(account_type || role || 'SCHOLAR').trim().toUpperCase();
    const userRole = requestedType === 'PARTNER' ? 'PARTNER' : 'SCHOLAR';

    const cleanPhone = normalizePhone(phone);
    let trialAlreadyUsed = false;

    if (userRole === 'SCHOLAR') {
      if (
        !first_name || !String(first_name).trim() ||
        !surname || !String(surname).trim() ||
        !university_name || !String(university_name).trim() ||
        !country || !String(country).trim() ||
        !city || !String(city).trim() ||
        !discipline || !String(discipline).trim()
      ) {
        return res.status(400).json({
          success: false,
          message: 'Scholar registration requires your first name, surname, university, country, city, and academic discipline.'
        });
      }

      if (cleanPhone) {
        const phoneMatch = await ScholarProfile.findOne({
          where: { phone: cleanPhone },
          attributes: ['id']
        });
        if (phoneMatch) {
          return res.status(409).json({
            success: false,
            message: 'This phone number is already linked to an existing scholar account. Please sign in instead.'
          });
        }
      }

      const duplicateScholar = await ScholarProfile.findOne({
        where: {
          [Op.and]: [
            sequelize.where(sequelize.fn('LOWER', sequelize.fn('TRIM', sequelize.col('first_name'))), first_name.trim().toLowerCase()),
            sequelize.where(sequelize.fn('LOWER', sequelize.fn('TRIM', sequelize.col('surname'))), surname.trim().toLowerCase()),
            sequelize.where(sequelize.fn('LOWER', sequelize.fn('TRIM', sequelize.col('university_name'))), university_name.trim().toLowerCase()),
            sequelize.where(sequelize.fn('LOWER', sequelize.fn('TRIM', sequelize.col('country'))), country.trim().toLowerCase())
          ]
        },
        attributes: ['id']
      });
      if (duplicateScholar) {
        return res.status(409).json({
          success: false,
          message: 'A scholar profile with this full name and university already exists. Please sign in or contact support@panafricanscholars.com.'
        });
      }

      trialAlreadyUsed = await hasRedeemedTrial({
        email: cleanEmail,
        phone: cleanPhone,
        firstName: first_name,
        surname,
        universityName: university_name,
        country
      });
    }

    const { user, profile } = await sequelize.transaction(async (t) => {
      const createdUser = await User.create({
        email: cleanEmail,
        normalized_email: dedupEmail,
        password_hash,
        role: userRole,
        avatar_url: '/default-avatar.svg',
        is_verified: true,
        token_version: 0
      }, { transaction: t });

      let createdProfile = null;
      if (userRole === 'SCHOLAR') {
        const now = new Date();
        createdProfile = await ScholarProfile.create({
          user_id: createdUser.id,
          title: VALID_TITLES.includes(title) ? title : 'Dr',
          highest_degree: VALID_DEGREES.includes(highest_degree) ? highest_degree : 'PhD',
          first_name: first_name.trim(),
          initials: initials && initials.trim() ? initials.trim() : null,
          surname: surname.trim(),
          gender: VALID_GENDERS.includes(gender) ? gender : 'Male',
          marital_status: VALID_MARITAL.includes(marital_status) ? marital_status : 'Married',
          official_email: cleanEmail,
          phone: cleanPhone || (phone && phone.trim() ? phone.trim() : null),
          nationality: (nationality || country).trim(),
          residence_country: residence_country && String(residence_country).trim() ? String(residence_country).trim() : null,
          country: country.trim(),
          city: city.trim(),
          university_name: university_name.trim(),
          discipline: discipline.trim(),
          fee_paid: !trialAlreadyUsed,
          paystack_reference: trialAlreadyUsed ? 'TRIAL-ALREADY-REDEEMED' : 'PROMO-2027-WAIVED',
          trial_started_at: now,
          trial_expires_at: trialAlreadyUsed ? now : new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000)
        }, { transaction: t });
      }

      return { user: createdUser, profile: createdProfile };
    });

    if (profile && !trialAlreadyUsed) {
      await recordTrialRedemption({
        email: cleanEmail,
        phone: cleanPhone,
        firstName: first_name,
        surname,
        universityName: university_name,
        country
      }, user.id);
    }

    if (profile) {
      clearDirectoryCache();
    }

    // Send welcome email asynchronously
    const welcomeName = profile
      ? `${profile.first_name} ${profile.surname}`
      : (organization_name && String(organization_name).trim()) || user.email.split('@')[0];
    emailService.sendWelcomeEmail({
      email: user.email,
      name: welcomeName,
      title: profile ? profile.title : (userRole === 'PARTNER' ? 'Partner' : 'Scholar'),
      role: userRole
    }).catch(e => console.error('Failed to send welcome email:', e.message));

    const token = generateToken(user);

    return res.status(201).json({
      success: true,
      message: 'Registration successful.',
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        avatar_url: user.avatar_url,
        profile: formatProfile(profile)
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

    if (!cleanEmail || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    // Fast indexed exact match first; fall back to LOWER() for legacy mixed-case accounts
    const userAttrs = [
      'id',
      'email',
      'password_hash',
      'role',
      'token_version',
      getSafeUserAvatarAttr(sequelize, 'User'),
      'is_verified',
      'created_at'
    ];
    const include = [{ model: ScholarProfile, as: 'profile' }];
    let user = await User.findOne({
      where: { email: cleanEmail },
      attributes: userAttrs,
      include
    });
    if (!user) {
      user = await User.findOne({
        where: sequelize.where(sequelize.fn('LOWER', sequelize.col('User.email')), cleanEmail),
        attributes: userAttrs,
        include
      });
    }

    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const token = generateToken(user);

    return res.json({
      success: true,
      message: 'Login successful.',
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        avatar_url: resolveAvatarUrl(user.avatar_url, {
          profileId: user.profile?.id,
          userId: user.id
        }),
        profile: formatProfile(user.profile)
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.getMe = async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id, {
      attributes: ['id', 'email', 'role', getSafeUserAvatarAttr(sequelize, 'User'), 'is_verified', 'created_at'],
      include: [{ model: ScholarProfile, as: 'profile' }]
    });

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const userData = user.toJSON();
    userData.profile = formatProfile(user.profile);
    userData.avatar_url = resolveAvatarUrl(userData.avatar_url, {
      profileId: userData.profile?.id,
      userId: userData.id
    });

    return res.json({
      success: true,
      user: userData
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.uploadAvatar = async (req, res) => {
  try {
    if (!req.file && !req.body.avatar_url) {
      return res.status(400).json({ success: false, message: 'No image file or URL provided.' });
    }

    const avatarUrl = req.file ? (req.file.path || req.file.secure_url) : req.body.avatar_url;

    await User.update({ avatar_url: avatarUrl }, { where: { id: req.user.id } });

    let responseAvatarUrl = avatarUrl;
    if (isDataImageAvatar(avatarUrl)) {
      const profile = await ScholarProfile.findOne({
        where: { user_id: req.user.id },
        attributes: ['id']
      });
      responseAvatarUrl = `${resolveAvatarUrl(avatarUrl, {
        profileId: profile?.id,
        userId: req.user.id
      })}?v=${Date.now()}`;
    }

    return res.json({
      success: true,
      message: 'Avatar updated successfully.',
      avatar_url: responseAvatarUrl
    });
  } catch (error) {
    console.error('Avatar upload error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Stream user avatar image by user ID when no public scholar profile link applies
exports.getUserAvatar = async (req, res) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(404).end();
    }
    const user = await User.findByPk(userId, { attributes: ['avatar_url'] });
    return sendStoredAvatarResponse(res, user?.avatar_url);
  } catch (error) {
    return res.status(500).end();
  }
};

const getPublicResetBaseUrl = () => {
  const raw = (
    process.env.CANONICAL_SITE_URL ||
    process.env.USER_CLIENT_URL ||
    'https://www.panafricanscholars.com'
  ).replace(/\/+$/, '');
  return raw === 'https://panafricanscholars.com'
    ? 'https://www.panafricanscholars.com'
    : raw;
};

exports.forgotPassword = async (req, res) => {
  try {
    const cleanEmail = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!cleanEmail) {
      return res.status(400).json({ success: false, message: 'Email address is required.' });
    }

    const user = await User.findOne({
      where: sequelize.where(sequelize.fn('LOWER', sequelize.col('User.email')), cleanEmail),
      include: [{ model: ScholarProfile, as: 'profile' }]
    });

    if (user) {
      const jwtBase = getJwtSecret();
      const resetSecret = `${jwtBase}:${user.password_hash}`;
      const resetToken = jwt.sign(
        { purpose: 'password_reset', id: user.id, email: user.email },
        resetSecret,
        { expiresIn: '1h' }
      );
      const resetUrl = `${getPublicResetBaseUrl()}/reset-password?token=${encodeURIComponent(resetToken)}`;
      const name = user.profile
        ? `${user.profile.title} ${user.profile.first_name} ${user.profile.surname}`
        : user.email.split('@')[0];

      emailService.sendPasswordResetEmail({
        email: user.email,
        name,
        resetUrl
      }).catch((e) => console.error('Failed to send reset password email:', e.message));
    }

    return res.json({
      success: true,
      message: 'If an account exists for that email address, a password reset link has been sent.'
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    return res.status(500).json({ success: false, message: 'Unable to process password reset request.' });
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const { token, password } = req.body;
    if (!token || typeof token !== 'string') {
      return res.status(400).json({ success: false, message: 'Reset token is required.' });
    }
    if (!password || typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ success: false, message: 'New password must be at least 6 characters.' });
    }

    const unverified = jwt.decode(token);
    if (!unverified || !unverified.id || unverified.purpose !== 'password_reset') {
      return res.status(400).json({ success: false, message: 'Invalid or expired reset link.' });
    }

    const user = await User.findByPk(unverified.id);
    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid or expired reset link.' });
    }

    const jwtBase = getJwtSecret();
    const resetSecret = `${jwtBase}:${user.password_hash}`;

    let verified;
    try {
      verified = jwt.verify(token, resetSecret);
    } catch (_) {
      return res.status(400).json({ success: false, message: 'This reset link is invalid or has already been used.' });
    }

    if (verified.purpose !== 'password_reset' || verified.id !== user.id) {
      return res.status(400).json({ success: false, message: 'Invalid reset token.' });
    }

    const salt = await bcrypt.genSalt(10);
    user.password_hash = await bcrypt.hash(password, salt);
    user.token_version = (user.token_version || 0) + 1;
    await user.save();

    return res.json({
      success: true,
      message: 'Password updated successfully. You can now sign in with your new password.'
    });
  } catch (error) {
    console.error('Reset password error:', error);
    return res.status(500).json({ success: false, message: 'Failed to reset password.' });
  }
};

exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Current password and new password are required.' });
    }
    if (typeof newPassword !== 'string' || newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'New password must be at least 6 characters.' });
    }

    const user = await User.findByPk(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Current password is incorrect.' });
    }

    const salt = await bcrypt.genSalt(10);
    user.password_hash = await bcrypt.hash(newPassword, salt);
    user.token_version = (user.token_version || 0) + 1;
    await user.save();

    const token = generateToken(user);
    return res.json({
      success: true,
      message: 'Password updated successfully. All other sessions have been signed out.',
      token
    });
  } catch (error) {
    console.error('Change password error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update password.' });
  }
};
