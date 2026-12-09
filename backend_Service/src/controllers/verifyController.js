const { AwardApplication, User, ScholarProfile, Award } = require('../models');
const {
  buildCertificateCode,
  buildVerificationDigest,
  computeCredentialHmac,
  parseCredentialCode
} = require('../utils/certificateAuth');

exports.verifyCertificate = async (req, res) => {
  try {
    const { code } = req.params;
    if (!code) {
      return res.status(400).json({ success: false, verified: false, message: 'Verification code is required.' });
    }

    const parsed = parseCredentialCode(code);
    if (!parsed || !parsed.applicationId) {
      return res.status(400).json({
        success: false,
        verified: false,
        message: 'Invalid credential code format. Expected format: AS-2027-0001 or AS-2027-0001-XXXX.'
      });
    }

    const app = await AwardApplication.findByPk(parsed.applicationId, {
      include: [
        {
          model: User,
          as: 'applicant',
          attributes: ['id', 'email'],
          include: [{ model: ScholarProfile, as: 'profile' }]
        },
        { model: Award, as: 'award' }
      ]
    });

    if (!app) {
      return res.status(404).json({
        success: false,
        verified: false,
        message: 'No awarded credential record matches this verification code.'
      });
    }

    // If a checksum suffix was included, verify it cryptographically against HMAC-SHA256
    const expectedTag = computeCredentialHmac(app).slice(0, 4);
    if (parsed.checksum && parsed.checksum !== expectedTag) {
      return res.status(404).json({
        success: false,
        verified: false,
        message: 'Credential verification failed: security checksum mismatch.'
      });
    }

    const canonicalCode = buildCertificateCode(app);
    const verificationDigest = buildVerificationDigest(app, canonicalCode);
    const profile = app.applicant?.profile;

    const scholarName = profile
      ? [profile.title, profile.first_name, profile.initials, profile.surname].filter(Boolean).join(' ') +
        (profile.highest_degree ? `, ${profile.highest_degree}` : '')
      : app.applicant?.email || 'Academic Laureate';

    const institution = profile?.university_name || 'Affiliated Academic Institution';
    const country = profile?.country || 'Africa';
    const awardTitle = app.award?.title || 'Pan-African Scholars Academic Excellence Award';
    const category = app.award?.category || 'Academic Research';
    const tier = app.award?.tier || 'Continental';
    const awardYear = app.award?.year || 2027;

    if (app.status === 'REJECTED') {
      return res.status(200).json({
        success: true,
        verified: false,
        data: {
          verificationCode: canonicalCode,
          status: 'REVOKED',
          edition: `${awardYear} Continental Edition`,
          recipientName: scholarName,
          institution,
          country,
          awardTitle,
          tier,
          category,
          citation: 'This credential record has been revoked or declined and is no longer active.',
          dateConferred: 'N/A',
          conferredBy: 'Pan-African Scholars Academic Council',
          signatories: [
            { name: 'Prof. Adebayo Ogunlesi', role: 'Continental Jury Chair' },
            { name: 'Dr. Amina Touré', role: 'Secretary-General, Academic Council' }
          ],
          blockchainStamp: verificationDigest
        }
      });
    }

    if (app.status !== 'APPROVED' && app.status !== 'AWARDED') {
      return res.status(404).json({
        success: false,
        verified: false,
        message: `Application #${app.id} is currently "${app.status}" and has not been conferred an official certificate.`
      });
    }

    const citation =
      (typeof app.admin_comments === 'string' && app.admin_comments.trim()) ||
      'Conferred in recognition of distinguished scholarship, peer-reviewed research impact, and academic leadership across Africa.';

    const conferredDateSource = app.updatedAt || app.updated_at || app.submitted_at;
    const dateConferred = conferredDateSource
      ? new Date(conferredDateSource).toLocaleDateString('en-US', {
          month: 'long',
          day: 'numeric',
          year: 'numeric'
        })
      : 'Academic Cycle 2027';

    return res.json({
      success: true,
      verified: true,
      data: {
        verificationCode: canonicalCode,
        status: 'AUTHENTIC & VERIFIED',
        edition: `${awardYear} Continental Edition`,
        recipientName: scholarName,
        institution,
        country,
        awardTitle,
        tier: `${tier} Laureate`,
        category,
        citation,
        dateConferred,
        conferredBy: 'Pan-African Scholars Academic Council',
        signatories: [
          { name: 'Prof. Adebayo Ogunlesi', role: 'Continental Jury Chair' },
          { name: 'Dr. Amina Touré', role: 'Secretary-General, Academic Council' }
        ],
        blockchainStamp: verificationDigest
      }
    });
  } catch (error) {
    console.error('Certificate verification error:', error);
    return res.status(500).json({
      success: false,
      verified: false,
      message: 'Internal server error during verification.'
    });
  }
};
