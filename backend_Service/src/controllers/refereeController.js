const crypto = require('crypto');
const { RefereeEndorsement, AwardApplication, User, ScholarProfile, Award } = require('../models');
const emailService = require('../services/emailService');
const { createUserNotification } = require('./notificationController');

exports.inviteReferee = async (req, res) => {
  try {
    const { applicationId } = req.params;
    const { refereeName, refereeEmail, refereeInstitution, refereeTitle } = req.body;

    if (!refereeName || !refereeEmail) {
      return res.status(400).json({ success: false, message: 'Referee name and email are required.' });
    }

    const application = await AwardApplication.findByPk(applicationId, {
      include: [
        {
          model: User,
          as: 'applicant',
          include: [{ model: ScholarProfile, as: 'profile' }]
        },
        { model: Award, as: 'award' }
      ]
    });

    if (!application) {
      return res.status(404).json({ success: false, message: 'Nomination application not found.' });
    }

    const isPrivileged = ['SUPER_ADMIN', 'REVIEWER'].includes(req.user?.role);
    if (!isPrivileged && application.user_id !== req.user?.id) {
      return res.status(403).json({ success: false, message: 'Forbidden. You do not own this application.' });
    }

    const cleanRefereeEmail = refereeEmail.trim().toLowerCase();
    const existingInvite = await RefereeEndorsement.findOne({
      where: { application_id: application.id, referee_email: cleanRefereeEmail },
      attributes: ['id', 'status']
    });
    if (existingInvite) {
      return res.status(409).json({
        success: false,
        message: 'This referee has already been invited for this nomination.'
      });
    }

    // Generate secure random token
    const token = crypto.randomBytes(24).toString('hex');

    const endorsement = await RefereeEndorsement.create({
      application_id: application.id,
      scholar_user_id: application.user_id,
      referee_name: refereeName.trim(),
      referee_email: cleanRefereeEmail,
      referee_institution: refereeInstitution ? refereeInstitution.trim() : null,
      referee_title: refereeTitle ? refereeTitle.trim() : null,
      token,
      status: 'INVITED'
    });

    const candidateProfile = application.applicant?.profile;
    const candidateName = candidateProfile
      ? `${candidateProfile.title || 'Prof.'} ${candidateProfile.first_name} ${candidateProfile.surname}`
      : 'Pan-African Scholar Candidate';
    
    const candidateInstitution =
      candidateProfile?.university_name || candidateProfile?.primary_affiliation || 'African Academic Institution';
    const awardTitle = application.award?.title || 'Pan-African Scholars Honors';
    const rawBaseUrl = (
      process.env.CANONICAL_SITE_URL ||
      process.env.USER_CLIENT_URL ||
      'https://www.panafricanscholars.com'
    ).replace(/\/+$/, '');
    const clientBaseUrl =
      rawBaseUrl === 'https://panafricanscholars.com'
        ? 'https://www.panafricanscholars.com'
        : rawBaseUrl;
    const endorsementUrl = `${clientBaseUrl}/endorse/${token}`;

    // Send invitation email in background
    emailService.sendRefereeInvitationEmail({
      refereeEmail: refereeEmail.trim(),
      refereeName: refereeName.trim(),
      candidateName,
      candidateInstitution,
      awardTitle,
      endorsementUrl
    }).catch(err => console.error('Referee email dispatch failed:', err));

    return res.status(201).json({
      success: true,
      message: `Invitation successfully dispatched to ${refereeEmail}`,
      endorsement: {
        id: endorsement.id,
        referee_name: endorsement.referee_name,
        referee_email: endorsement.referee_email,
        referee_institution: endorsement.referee_institution,
        status: endorsement.status,
        token: endorsement.token,
        endorsementUrl
      }
    });

  } catch (error) {
    console.error('Invite referee error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.remindReferee = async (req, res) => {
  try {
    const { applicationId } = req.params;
    const { refereeEmail, refereeName } = req.body;
    const cleanEmail = typeof refereeEmail === 'string' ? refereeEmail.trim().toLowerCase() : '';

    if (!cleanEmail) {
      return res.status(400).json({ success: false, message: 'Referee email is required.' });
    }

    const application = await AwardApplication.findByPk(applicationId, {
      include: [
        {
          model: User,
          as: 'applicant',
          include: [{ model: ScholarProfile, as: 'profile' }]
        },
        { model: Award, as: 'award' }
      ]
    });

    if (!application) {
      return res.status(404).json({ success: false, message: 'Nomination application not found.' });
    }

    const isPrivileged = ['SUPER_ADMIN', 'REVIEWER'].includes(req.user?.role);
    if (!isPrivileged && application.user_id !== req.user?.id) {
      return res.status(403).json({ success: false, message: 'Forbidden. You do not own this application.' });
    }

    let endorsement = await RefereeEndorsement.findOne({
      where: { application_id: application.id, referee_email: cleanEmail }
    });

    if (endorsement && endorsement.status === 'SUBMITTED') {
      return res.status(400).json({ success: false, message: 'This referee has already submitted their endorsement.' });
    }

    const REMIND_COOLDOWN_MS = 24 * 60 * 60 * 1000;
    if (endorsement) {
      const lastTouched = new Date(endorsement.updatedAt || endorsement.updated_at || endorsement.createdAt || endorsement.created_at || 0).getTime();
      if (lastTouched > 0 && Date.now() - lastTouched < REMIND_COOLDOWN_MS) {
        return res.status(429).json({
          success: false,
          message: 'A reminder was already sent to this referee within the last 24 hours.'
        });
      }
      endorsement.changed('updatedAt', true);
      await endorsement.save();
    }

    if (!endorsement) {
      const token = crypto.randomBytes(24).toString('hex');
      endorsement = await RefereeEndorsement.create({
        application_id: application.id,
        scholar_user_id: application.user_id,
        referee_name: (refereeName && refereeName.trim()) || cleanEmail,
        referee_email: cleanEmail,
        token,
        status: 'INVITED'
      });
    }

    const candidateProfile = application.applicant?.profile;
    const candidateName = candidateProfile
      ? `${candidateProfile.title || 'Prof.'} ${candidateProfile.first_name} ${candidateProfile.surname}`
      : 'Pan-African Scholar Candidate';
    const candidateInstitution =
      candidateProfile?.university_name || candidateProfile?.primary_affiliation || 'African Academic Institution';
    const awardTitle = application.award?.title || 'Pan-African Scholars Honors';
    const rawBaseUrl = (
      process.env.CANONICAL_SITE_URL ||
      process.env.USER_CLIENT_URL ||
      'https://www.panafricanscholars.com'
    ).replace(/\/+$/, '');
    const clientBaseUrl =
      rawBaseUrl === 'https://panafricanscholars.com'
        ? 'https://www.panafricanscholars.com'
        : rawBaseUrl;
    const endorsementUrl = `${clientBaseUrl}/endorse/${endorsement.token}`;

    await emailService.sendRefereeInvitationEmail({
      refereeEmail: endorsement.referee_email,
      refereeName: endorsement.referee_name,
      candidateName,
      candidateInstitution,
      awardTitle,
      endorsementUrl
    });

    return res.json({
      success: true,
      message: `Reminder email sent to ${endorsement.referee_name} (${endorsement.referee_email}).`
    });
  } catch (error) {
    console.error('Remind referee error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

exports.getEndorsementByToken = async (req, res) => {
  try {
    const { token } = req.params;
    if (!token) {
      return res.status(400).json({ success: false, message: 'Endorsement token required.' });
    }

    const endorsement = await RefereeEndorsement.findOne({
      where: { token },
      include: [
        {
          model: AwardApplication,
          as: 'application',
          include: [
            {
              model: User,
              as: 'applicant',
              include: [{ model: ScholarProfile, as: 'profile' }]
            },
            { model: Award, as: 'award' }
          ]
        }
      ]
    });

    if (!endorsement) {
      return res.status(404).json({ success: false, message: 'Invalid or expired endorsement token.' });
    }

    const app = endorsement.application;
    const profile = app?.applicant?.profile;
    const candidateName = profile
      ? `${profile.title || 'Prof.'} ${profile.first_name} ${profile.surname}, ${profile.highest_degree || 'PhD'}`
      : 'Pan-African Scholar Candidate';

    return res.json({
      success: true,
      endorsement: {
        id: endorsement.id,
        referee_name: endorsement.referee_name,
        referee_email: endorsement.referee_email,
        referee_institution: endorsement.referee_institution,
        referee_title: endorsement.referee_title,
        status: endorsement.status,
        submitted_at: endorsement.submitted_at,
        ratings: endorsement.ratings,
        confidential_comments: endorsement.confidential_comments,
        candidate: {
          name: candidateName,
          institution: profile?.primary_affiliation || 'Academic Institution',
          faculty: profile?.faculty || 'Academic Faculty',
          country: profile?.nationality || 'Africa',
          awardTitle: app?.award?.title || 'Academic Excellence Award',
          category: app?.award?.category || 'STEM & Continental Research'
        }
      }
    });

  } catch (error) {
    console.error('Get endorsement error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.submitEndorsement = async (req, res) => {
  try {
    const { token } = req.params;
    const { ratings, confidential_comments, recommendation_letter_url } = req.body;

    const endorsement = await RefereeEndorsement.findOne({ where: { token } });
    if (!endorsement) {
      return res.status(404).json({ success: false, message: 'Endorsement token not found.' });
    }

    endorsement.ratings = ratings || { academicRigor: 5, continentalImpact: 5, leadership: 5 };
    endorsement.confidential_comments = confidential_comments || '';
    endorsement.recommendation_letter_url = recommendation_letter_url || null;
    endorsement.status = 'SUBMITTED';
    endorsement.submitted_at = new Date();
    await endorsement.save();

    // Create notification and send email to the applicant
    createUserNotification({
      userId: endorsement.scholar_user_id,
      title: 'Peer Endorsement Received',
      message: `Your referee ${endorsement.referee_name} has submitted their confidential recommendation for your nomination dossier.`,
      type: 'REFEREE',
      link: '/dashboard',
      sendEmail: true
    }).catch(err => console.error('Notification creation failed:', err));

    return res.json({
      success: true,
      message: 'Confidential endorsement successfully submitted to the Continental Academic Jury.',
      endorsement
    });

  } catch (error) {
    console.error('Submit endorsement error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getApplicationReferees = async (req, res) => {
  try {
    const { applicationId } = req.params;
    const application = await AwardApplication.findByPk(applicationId, { attributes: ['id', 'user_id'] });
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found.' });
    }

    const isPrivileged = ['SUPER_ADMIN', 'REVIEWER'].includes(req.user?.role);
    if (!isPrivileged && application.user_id !== req.user?.id) {
      return res.status(403).json({ success: false, message: 'Forbidden. You do not own this application.' });
    }

    const attrs = ['id', 'referee_name', 'referee_email', 'referee_institution', 'referee_title', 'status', 'submitted_at', 'createdAt'];
    if (isPrivileged) {
      attrs.push('token');
    }

    const referees = await RefereeEndorsement.findAll({
      where: { application_id: applicationId },
      attributes: attrs
    });

    res.json({ success: true, referees });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
