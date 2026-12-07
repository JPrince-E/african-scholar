const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { sequelize, User, ScholarProfile } = require('../models');
const emailService = require('../services/emailService');
const { formatProfile, clearDirectoryCache } = require('./profileController');

const VALID_TITLES = ['Dr', 'Assistant Prof', 'Associate Prof', 'Full Prof'];
const VALID_DEGREES = ['PhD', 'DSc'];
const VALID_GENDERS = ['Male', 'Female'];
const VALID_MARITAL = ['Single', 'Married'];

const generateToken = (user) => {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET || 'super_secret_jwt_key_african_scholar_2027',
    { expiresIn: '30d' }
  );
};

exports.register = async (req, res) => {
  try {
    const {
      email,
      password,
      role,
      title,
      highest_degree,
      first_name,
      initials,
      surname,
      gender,
      marital_status,
      phone,
      nationality,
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

    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);

    // Default role is SCHOLAR, unless specified role is allowed
    const userRole = (role && ['SUPER_ADMIN', 'REVIEWER', 'SCHOLAR'].includes(role)) ? role : 'SCHOLAR';

    const hasProfileDetails = Boolean(
      userRole === 'SCHOLAR' &&
      typeof first_name === 'string' && first_name.trim() &&
      typeof surname === 'string' && surname.trim()
    );

    if (hasProfileDetails) {
      if (!university_name || !university_name.trim() || !country || !country.trim() || !city || !city.trim() || !discipline || !discipline.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Please provide your university, country, city, and academic discipline.'
        });
      }
    }

    const { user, profile } = await sequelize.transaction(async (t) => {
      const createdUser = await User.create({
        email: cleanEmail,
        password_hash,
        role: userRole,
        avatar_url: '/default-avatar.svg',
        is_verified: true
      }, { transaction: t });

      let createdProfile = null;
      if (hasProfileDetails) {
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
          phone: phone && phone.trim() ? phone.trim() : null,
          nationality: (nationality || country).trim(),
          country: country.trim(),
          city: city.trim(),
          university_name: university_name.trim(),
          discipline: discipline.trim(),
          fee_paid: true,
          paystack_reference: 'PROMO-2027-WAIVED',
          trial_started_at: now,
          trial_expires_at: new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000)
        }, { transaction: t });
      }

      return { user: createdUser, profile: createdProfile };
    });

    if (profile) {
      clearDirectoryCache();
    }

    // Send welcome email asynchronously
    emailService.sendWelcomeEmail({
      email: user.email,
      name: profile ? `${profile.first_name} ${profile.surname}` : user.email.split('@')[0],
      title: profile ? profile.title : 'Scholar'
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

    const user = await User.findOne({
      where: sequelize.where(sequelize.fn('LOWER', sequelize.col('User.email')), cleanEmail),
      include: [{ model: ScholarProfile, as: 'profile' }]
    });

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
        avatar_url: user.avatar_url,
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
      attributes: ['id', 'email', 'role', 'avatar_url', 'is_verified', 'created_at'],
      include: [{ model: ScholarProfile, as: 'profile' }]
    });

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const userData = user.toJSON();
    userData.profile = formatProfile(user.profile);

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

    return res.json({
      success: true,
      message: 'Avatar updated successfully.',
      avatar_url: avatarUrl
    });
  } catch (error) {
    console.error('Avatar upload error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};
