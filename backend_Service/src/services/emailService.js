const nodemailer = require('nodemailer');
const { Sentry, isSentryEnabled } = require('../config/sentry');

const RAW_CLIENT_URL = (
  process.env.CANONICAL_SITE_URL ||
  process.env.USER_CLIENT_URL ||
  'https://www.panafricanscholars.com'
).replace(/\/+$/, '');

const PUBLIC_SITE_URL =
  RAW_CLIENT_URL === 'https://panafricanscholars.com'
    ? 'https://www.panafricanscholars.com'
    : RAW_CLIENT_URL;

const DEFAULT_REPLY_TO = (process.env.EMAIL_REPLY_TO || 'support@panafricanscholars.com').trim();
const DEFAULT_RESEND_FROM =
  process.env.EMAIL_FROM || 'Pan-African Scholars <awards@mail.panafricanscholars.com>';

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const htmlToPlainText = (html = '') =>
  String(html)
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<\/(p|div|h1|h2|h3|h4|li|tr)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<a[^>]*href=["']([^"']+)["'][^>]*>(.*?)<\/a>/gi, '$2 ($1)')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const createSmtpTransporter = () => {
  const host = process.env.SMTP_HOST || 'smtp.gmail.com';
  const port = parseInt(process.env.SMTP_PORT || '587', 10);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS ? process.env.SMTP_PASS.replace(/\s+/g, '') : '';

  if (!user || !pass) return null;

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass }
  });
};

const sendViaResend = async ({ from, to, replyTo, subject, html, text }) => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json'
      },
      signal: controller.signal,
      body: JSON.stringify({
        from,
        to: Array.isArray(to) ? to : [to],
        reply_to: replyTo,
        subject,
        html,
        text
      })
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.message || `Resend HTTP ${response.status}`);
    }
    return { success: true, provider: 'resend', messageId: data.id };
  } finally {
    clearTimeout(timeoutId);
  }
};

const sendMail = async ({ to, subject, html, text, replyTo = DEFAULT_REPLY_TO }) => {
  const plainText = text || htmlToPlainText(html);

  try {
    if (process.env.RESEND_API_KEY) {
      const result = await sendViaResend({
        from: DEFAULT_RESEND_FROM,
        to,
        replyTo,
        subject,
        html,
        text: plainText
      });
      console.log(`[EmailService Resend] Sent to ${to}: ${result.messageId}`);
      return result;
    }

    const transporter = createSmtpTransporter();
    if (!transporter) {
      console.log(`[EmailService Simulated] To: ${to} | Subject: ${subject}`);
      return { success: true, simulated: true, provider: 'simulated' };
    }

    const smtpFrom =
      process.env.EMAIL_FROM ||
      `"Pan-African Scholars" <${process.env.SMTP_USER}>`;

    const info = await transporter.sendMail({
      from: smtpFrom,
      replyTo,
      to,
      subject,
      html,
      text: plainText
    });

    console.log(`[EmailService SMTP] Sent to ${to}: ${info.messageId}`);
    return { success: true, provider: 'smtp', messageId: info.messageId };
  } catch (error) {
    console.error(`[EmailService Error] Failed sending email to ${to}:`, error.message);
    if (isSentryEnabled) {
      Sentry.captureException(error, {
        tags: { service: 'email' },
        extra: { subject, provider: process.env.RESEND_API_KEY ? 'resend' : 'smtp' }
      });
    }
    return { success: false, error: error.message };
  }
};

const emailLayout = ({ heading, bodyHtml }) => `
  <div style="background-color: #f8fafc; padding: 32px 16px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #0f172a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
      <tr>
        <td style="padding: 24px 32px; border-bottom: 1px solid #e2e8f0; background-color: #091e3a;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
            <tr>
              <td style="vertical-align: middle;">
                <span style="font-size: 16px; font-weight: 700; color: #ffffff; letter-spacing: -0.2px;">Pan-African Scholars</span>
              </td>
            </tr>
          </table>
          ${heading ? `<h1 style="margin: 12px 0 0; font-size: 20px; font-weight: 700; color: #ffffff; line-height: 1.3;">${escapeHtml(heading)}</h1>` : ''}
        </td>
      </tr>
      <tr>
        <td style="padding: 28px 32px; font-size: 14px; line-height: 1.65; color: #334155;">
          ${bodyHtml}
        </td>
      </tr>
      <tr>
        <td style="padding: 20px 32px; background-color: #f8fafc; border-top: 1px solid #e2e8f0; font-size: 12px; line-height: 1.5; color: #64748b;">
          <p style="margin: 0 0 4px;">Pan-African Scholars · <a href="${PUBLIC_SITE_URL}" style="color: #2563eb; text-decoration: none;">www.panafricanscholars.com</a></p>
          <p style="margin: 0;">Questions? Reply to this email or contact <a href="mailto:${escapeHtml(DEFAULT_REPLY_TO)}" style="color: #2563eb; text-decoration: none;">${escapeHtml(DEFAULT_REPLY_TO)}</a>.</p>
        </td>
      </tr>
    </table>
  </div>
`;

const ctaButton = (href, label) => `
  <div style="margin: 24px 0 8px;">
    <a href="${escapeHtml(href)}" style="display: inline-block; background-color: #c93800; color: #ffffff; text-decoration: none; padding: 11px 22px; border-radius: 8px; font-size: 14px; font-weight: 600;">
      ${escapeHtml(label)}
    </a>
  </div>
`;

exports.sendWelcomeEmail = async ({ email, name, title, role = 'SCHOLAR' }) => {
  const isPartner = role === 'PARTNER';
  const greeting = isPartner
    ? (name || 'Partner')
    : (title && name ? `${title} ${name}` : (name || 'Scholar'));
  const html = emailLayout({
    heading: 'Welcome to Pan-African Scholars',
    bodyHtml: isPartner
      ? `
      <p style="margin-top: 0;">Dear ${escapeHtml(greeting)},</p>
      <p>Your Partner &amp; Advertiser account on Pan-African Scholars is ready.</p>
      <p>From your dashboard, you can book advertisement placements, download pro-forma invoices, and track campaign impressions and clicks.</p>
      ${ctaButton(`${PUBLIC_SITE_URL}/dashboard`, 'Open Partner Dashboard')}
    `
      : `
      <p style="margin-top: 0;">Dear ${escapeHtml(greeting)},</p>
      <p>Your account on the Pan-African Scholars registry is ready.</p>
      <p>From your dashboard, you can update your academic metrics, link your publications, and submit award nominations.</p>
      ${ctaButton(`${PUBLIC_SITE_URL}/dashboard`, 'Open Scholar Dashboard')}
    `
  });

  return sendMail({
    to: email,
    subject: 'Welcome to Pan-African Scholars',
    html
  });
};

exports.sendPasswordResetEmail = async ({ email, name, resetUrl }) => {
  const html = emailLayout({
    heading: 'Reset Your Password',
    bodyHtml: `
      <p style="margin-top: 0;">Hello ${escapeHtml(name || 'there')},</p>
      <p>We received a request to reset the password for your Pan-African Scholars account (<strong>${escapeHtml(email)}</strong>).</p>
      <p>Click the button below to choose a new password. This link expires in 1 hour.</p>
      ${ctaButton(resetUrl, 'Reset Password')}
      <p style="margin-top: 20px; font-size: 12px; color: #64748b;">
        If you did not request a password reset, you can safely ignore this email.
      </p>
    `
  });

  return sendMail({
    to: email,
    subject: 'Password Reset Request — Pan-African Scholars',
    html
  });
};

exports.sendApplicationSubmittedEmail = async ({ email, name, awardTitle, tier, applicationId }) => {
  const html = emailLayout({
    heading: 'Nomination Received',
    bodyHtml: `
      <p style="margin-top: 0;">Dear ${escapeHtml(name || 'Colleague')},</p>
      <p>Your nomination application has been submitted and queued for evaluation.</p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 18px 0; border: 1px solid #e2e8f0; border-radius: 8px; background-color: #f8fafc;">
        <tr>
          <td style="padding: 14px 18px; font-size: 13px;">
            <div style="margin-bottom: 6px;"><span style="color: #64748b;">Reference:</span> <strong style="color: #0f172a;">AS-NOM-${escapeHtml(applicationId)}</strong></div>
            <div style="margin-bottom: 6px;"><span style="color: #64748b;">Award:</span> <strong style="color: #0f172a;">${escapeHtml(awardTitle)}</strong></div>
            <div><span style="color: #64748b;">Tier:</span> <strong style="color: #0f172a;">${escapeHtml(tier)}</strong></div>
          </td>
        </tr>
      </table>
      ${ctaButton(`${PUBLIC_SITE_URL}/dashboard`, 'Track Application Status')}
    `
  });

  return sendMail({
    to: email,
    subject: `Nomination Received: ${awardTitle}`,
    html
  });
};

exports.sendApplicationVerdictEmail = async ({ email, name, awardTitle, tier, status, adminComments, scoreDetails }) => {
  const statusLabels = {
    APPROVED: 'Approved',
    UNDER_REVIEW: 'Under Review',
    REJECTED: 'Not Approved'
  };
  const label = statusLabels[status] || status;

  const html = emailLayout({
    heading: `Nomination Update: ${label}`,
    bodyHtml: `
      <p style="margin-top: 0;">Dear ${escapeHtml(name || 'Colleague')},</p>
      <p>Your nomination for <strong>${escapeHtml(awardTitle)}</strong> (${escapeHtml(tier)} Tier) has been updated to: <strong>${escapeHtml(label)}</strong>.</p>
      ${adminComments ? `
        <div style="margin: 18px 0; padding: 14px 16px; border-left: 3px solid #091e3a; background-color: #f8fafc;">
          <div style="font-size: 12px; font-weight: 700; color: #475569; margin-bottom: 4px;">Committee Remarks</div>
          <div style="font-size: 13px; color: #1e293b;">${escapeHtml(adminComments)}</div>
        </div>
      ` : ''}
      ${scoreDetails && scoreDetails.total_score ? `
        <p style="font-size: 13px;">Evaluation Score: <strong>${escapeHtml(scoreDetails.total_score)} / 100</strong></p>
      ` : ''}
      ${ctaButton(`${PUBLIC_SITE_URL}/dashboard`, 'View on Dashboard')}
    `
  });

  return sendMail({
    to: email,
    subject: `Nomination Update (${label}): ${awardTitle}`,
    html
  });
};

exports.sendLaureateAwardEmail = async ({ email, name, awardTitle, tier, prizeAmount, citation, certificateCode }) => {
  const safeCode = certificateCode || 'AS-2027-0001';
  const verifyUrl = `${PUBLIC_SITE_URL}/verify/${encodeURIComponent(safeCode)}`;

  const html = emailLayout({
    heading: 'Award Winner Announcement',
    bodyHtml: `
      <p style="margin-top: 0;">Dear ${escapeHtml(name)},</p>
      <p>Congratulations. Your nomination has been selected as an official winner of <strong>${escapeHtml(awardTitle)}</strong> (${escapeHtml(tier)} Tier).</p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 18px 0; border: 1px solid #e2e8f0; border-radius: 8px; background-color: #f8fafc;">
        <tr>
          <td style="padding: 16px 18px; font-size: 13px;">
            ${prizeAmount ? `<div style="margin-bottom: 6px;"><span style="color: #64748b;">Prize Honorarium:</span> <strong style="color: #0f172a;">${escapeHtml(prizeAmount)}</strong></div>` : ''}
            <div><span style="color: #64748b;">Certificate Code:</span> <strong style="font-family: monospace; color: #0f172a;">${escapeHtml(safeCode)}</strong></div>
          </td>
        </tr>
      </table>
      ${citation ? `
        <div style="margin: 18px 0; padding: 14px 16px; border-left: 3px solid #c93800; background-color: #f8fafc;">
          <div style="font-size: 12px; font-weight: 700; color: #475569; margin-bottom: 4px;">Citation</div>
          <div style="font-size: 13px; color: #1e293b;">${escapeHtml(citation)}</div>
        </div>
      ` : ''}
      ${ctaButton(verifyUrl, 'Verify Award Certificate')}
    `
  });

  return sendMail({
    to: email,
    subject: `Award Winner Announcement: ${awardTitle}`,
    html
  });
};

exports.sendRefereeInvitationEmail = async ({
  refereeEmail,
  refereeName,
  candidateName,
  candidateInstitution,
  awardTitle,
  endorsementUrl
}) => {
  const html = emailLayout({
    heading: 'Referee Endorsement Request',
    bodyHtml: `
      <p style="margin-top: 0;">Dear ${escapeHtml(refereeName || 'Colleague')},</p>
      <p><strong>${escapeHtml(candidateName)}</strong> (${escapeHtml(candidateInstitution || 'Academic Institution')}) has listed you as an academic referee for <strong>${escapeHtml(awardTitle || 'Pan-African Scholars Awards')}</strong>.</p>
      <p>Please use the confidential link below to submit your assessment or upload a recommendation letter. No account registration is required.</p>
      ${ctaButton(endorsementUrl, 'Complete Endorsement')}
    `
  });

  return sendMail({
    to: refereeEmail,
    subject: `Referee Request: ${candidateName} — Pan-African Scholars`,
    html
  });
};

exports.sendAdvertisementConfirmationEmail = async ({
  contactEmail,
  contactName,
  businessName,
  headline,
  pricingTier,
  amountUsd,
  paymentStatus
}) => {
  const html = emailLayout({
    heading: 'Advertisement Inquiry Received',
    bodyHtml: `
      <p style="margin-top: 0;">Hello ${escapeHtml(contactName || businessName)},</p>
      <p>We received your advertisement submission for <strong>${escapeHtml(businessName)}</strong>. Our team will review the placement details and follow up shortly.</p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 18px 0; border: 1px solid #e2e8f0; border-radius: 8px; background-color: #f8fafc;">
        <tr>
          <td style="padding: 14px 18px; font-size: 13px;">
            <div style="margin-bottom: 6px;"><span style="color: #64748b;">Headline:</span> <strong style="color: #0f172a;">${escapeHtml(headline)}</strong></div>
            <div style="margin-bottom: 6px;"><span style="color: #64748b;">Plan Tier:</span> <strong style="color: #0f172a;">${escapeHtml(pricingTier)} ($${escapeHtml(amountUsd)})</strong></div>
            <div><span style="color: #64748b;">Payment Status:</span> <strong style="color: #0f172a;">${escapeHtml(paymentStatus)}</strong></div>
          </td>
        </tr>
      </table>
    `
  });

  return sendMail({
    to: contactEmail,
    subject: `Advertisement Submission Received: ${businessName}`,
    html
  });
};

exports.sendAdvertisementApprovedEmail = async ({
  contactEmail,
  contactName,
  businessName,
  headline,
  campaignCode,
  placement,
  pricingTier,
  startsAt,
  expiresAt,
  dailyStartHour,
  dailyEndHour
}) => {
  const scheduleText =
    pricingTier === 'HOURLY' && dailyStartHour !== null && dailyEndHour !== null
      ? `${String(dailyStartHour).padStart(2, '0')}:00–${String(dailyEndHour).padStart(2, '0')} UTC (${new Date(startsAt).toUTCString().slice(0, 16)})`
      : `${new Date(startsAt).toLocaleDateString('en-GB')} to ${new Date(expiresAt).toLocaleDateString('en-GB')}`;

  const html = emailLayout({
    heading: 'Advertisement Campaign Approved',
    bodyHtml: `
      <p style="margin-top: 0;">Hello ${escapeHtml(contactName || businessName)},</p>
      <p>Your advertisement campaign <strong>${escapeHtml(campaignCode || '')}</strong> for <strong>${escapeHtml(businessName)}</strong> has been approved and automated for live rotation.</p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 18px 0; border: 1px solid #e2e8f0; border-radius: 8px; background-color: #f8fafc;">
        <tr>
          <td style="padding: 14px 18px; font-size: 13px;">
            <div style="margin-bottom: 6px;"><span style="color: #64748b;">Headline:</span> <strong style="color: #0f172a;">${escapeHtml(headline)}</strong></div>
            <div style="margin-bottom: 6px;"><span style="color: #64748b;">Placement:</span> <strong style="color: #0f172a;">${escapeHtml(placement)} (${escapeHtml(pricingTier)})</strong></div>
            <div><span style="color: #64748b;">Active Schedule:</span> <strong style="color: #0f172a;">${escapeHtml(scheduleText)}</strong></div>
          </td>
        </tr>
      </table>
      ${ctaButton('View Campaign Analytics', `${PUBLIC_SITE_URL}/dashboard`)}
    `
  });

  return sendMail({
    to: contactEmail,
    subject: `Campaign Approved (${campaignCode || businessName}): ${headline}`,
    html
  });
};

exports.sendAdvertisementRejectedEmail = async ({
  contactEmail,
  contactName,
  businessName,
  headline,
  campaignCode,
  adminNotes
}) => {
  const html = emailLayout({
    heading: 'Advertisement Review Update',
    bodyHtml: `
      <p style="margin-top: 0;">Hello ${escapeHtml(contactName || businessName)},</p>
      <p>Your advertisement submission <strong>${escapeHtml(campaignCode || '')}</strong> (<strong>${escapeHtml(headline)}</strong>) could not be approved in its current form.</p>
      ${
        adminNotes
          ? `<div style="margin: 18px 0; padding: 14px 16px; border-left: 3px solid #c93800; background-color: #f8fafc;">
               <div style="font-size: 12px; font-weight: 700; color: #64748b; text-transform: uppercase; margin-bottom: 4px;">Editorial Notes</div>
               <div style="font-size: 13px; color: #1e293b;">${escapeHtml(adminNotes)}</div>
             </div>`
          : ''
      }
      <p>Please reply to this email or contact support if you would like to update your creative and resubmit.</p>
    `
  });

  return sendMail({
    to: contactEmail,
    subject: `Campaign Update (${campaignCode || businessName})`,
    html
  });
};

exports.sendAdvertisementExpiredEmail = async ({
  contactEmail,
  contactName,
  businessName,
  headline,
  campaignCode,
  impressionsCount,
  clicksCount
}) => {
  const impressions = Number(impressionsCount || 0);
  const clicks = Number(clicksCount || 0);
  const ctr = impressions > 0 ? ((clicks / impressions) * 100).toFixed(2) : '0.00';

  const html = emailLayout({
    heading: 'Campaign Completed — Performance Summary',
    bodyHtml: `
      <p style="margin-top: 0;">Hello ${escapeHtml(contactName || businessName)},</p>
      <p>Your scheduled advertisement campaign <strong>${escapeHtml(campaignCode || '')}</strong> (<strong>${escapeHtml(headline)}</strong>) has completed its run and was automatically concluded.</p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 18px 0; border: 1px solid #e2e8f0; border-radius: 8px; background-color: #f8fafc;">
        <tr>
          <td style="padding: 14px 18px; font-size: 13px;">
            <div style="margin-bottom: 6px;"><span style="color: #64748b;">Total Impressions:</span> <strong style="color: #0f172a;">${impressions.toLocaleString()}</strong></div>
            <div style="margin-bottom: 6px;"><span style="color: #64748b;">Total Clicks:</span> <strong style="color: #0f172a;">${clicks.toLocaleString()}</strong></div>
            <div><span style="color: #64748b;">Click-Through Rate (CTR):</span> <strong style="color: #0f172a;">${ctr}%</strong></div>
          </td>
        </tr>
      </table>
      ${ctaButton('Book Another Campaign', `${PUBLIC_SITE_URL}/#advertisements-section`)}
    `
  });

  return sendMail({
    to: contactEmail,
    subject: `Campaign Summary (${campaignCode || businessName}): ${impressions.toLocaleString()} views`,
    html
  });
};

exports.sendContactInquiryEmail = async ({ name, email, category, subject, message }) => {
  const supportInbox = (process.env.SUPPORT_INBOX_EMAIL || DEFAULT_REPLY_TO).trim();
  const safeCategory = category || 'General Inquiry';
  const safeSubject = subject && subject.trim() ? subject.trim() : safeCategory;

  const html = emailLayout({
    heading: `New Contact Message: ${safeCategory}`,
    bodyHtml: `
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 0 0 18px; border: 1px solid #e2e8f0; border-radius: 8px; background-color: #f8fafc;">
        <tr>
          <td style="padding: 14px 18px; font-size: 13px;">
            <div style="margin-bottom: 6px;"><span style="color: #64748b;">From:</span> <strong style="color: #0f172a;">${escapeHtml(name)}</strong> (${escapeHtml(email)})</div>
            <div style="margin-bottom: 6px;"><span style="color: #64748b;">Topic:</span> <strong style="color: #0f172a;">${escapeHtml(safeCategory)}</strong></div>
            <div><span style="color: #64748b;">Subject:</span> <strong style="color: #0f172a;">${escapeHtml(safeSubject)}</strong></div>
          </td>
        </tr>
      </table>
      <div style="white-space: pre-wrap; font-size: 14px; color: #1e293b; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px;">${escapeHtml(message)}</div>
    `
  });

  return sendMail({
    to: supportInbox,
    replyTo: email,
    subject: `[Contact — ${safeCategory}] ${safeSubject}`,
    html
  });
};

exports.sendContactAcknowledgementEmail = async ({ name, email, subject }) => {
  const html = emailLayout({
    heading: 'We Received Your Message',
    bodyHtml: `
      <p style="margin-top: 0;">Hello ${escapeHtml(name)},</p>
      <p>Thank you for contacting Pan-African Scholars${subject ? ` regarding <strong>${escapeHtml(subject)}</strong>` : ''}.</p>
      <p>Your message has been delivered to our team at <a href="mailto:${escapeHtml(DEFAULT_REPLY_TO)}" style="color: #2563eb; text-decoration: none;">${escapeHtml(DEFAULT_REPLY_TO)}</a>, and we will respond shortly.</p>
    `
  });

  return sendMail({
    to: email,
    subject: 'We received your message — Pan-African Scholars',
    html
  });
};

exports.sendNotificationEmail = async ({ to, name, title, message, link = '/dashboard' }) => {
  if (!to || !title || !message) return { success: false, error: 'Missing recipient, title, or message' };

  const targetUrl = /^https?:\/\//i.test(link)
    ? link
    : `${PUBLIC_SITE_URL}${link.startsWith('/') ? link : `/${link}`}`;

  const html = emailLayout({
    heading: title,
    bodyHtml: `
      <p style="margin-top: 0;">Hello ${escapeHtml(name || 'Scholar')},</p>
      <div style="font-size: 14px; color: #1e293b; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 16px 0;">
        ${escapeHtml(message)}
      </div>
      ${ctaButton('Open Pan-African Scholars', targetUrl)}
    `
  });

  return sendMail({
    to,
    subject: `${title} — Pan-African Scholars`,
    html
  });
};

exports.sendVerificationEmail = async ({ email, name, token }) => {
  if (!email || !token) return { success: false, error: 'Missing email or token' };
  const verifyUrl = `${PUBLIC_SITE_URL}/?verify_token=${encodeURIComponent(token)}`;
  const html = emailLayout({
    heading: 'Verify Your Email Address',
    bodyHtml: `
      <p style="margin-top: 0;">Hello ${escapeHtml(name || 'Scholar')},</p>
      <p>Thank you for registering on <strong>Pan-African Scholars</strong>. Please verify your email address to activate your account and sign in.</p>
      ${ctaButton('Verify My Email Address', verifyUrl)}
      <p style="font-size: 13px; color: #64748b;">This link expires in 24 hours. If you did not create an account, you can safely ignore this email.</p>
    `
  });
  return sendMail({
    to: email,
    subject: 'Verify your email — Pan-African Scholars',
    html
  });
};

exports.sendEmailChangeVerification = async ({ oldEmail, newEmail, name, token }) => {
  if (!newEmail || !token) return { success: false, error: 'Missing newEmail or token' };
  const confirmUrl = `${PUBLIC_SITE_URL}/?confirm_email_token=${encodeURIComponent(token)}`;
  const confirmHtml = emailLayout({
    heading: 'Confirm Your New Sign-In Email',
    bodyHtml: `
      <p style="margin-top: 0;">Hello ${escapeHtml(name || 'Scholar')},</p>
      <p>You requested to change your Pan-African Scholars sign-in email to <strong>${escapeHtml(newEmail)}</strong>.</p>
      <p>Click the button below to confirm and complete this change:</p>
      ${ctaButton('Confirm New Email Address', confirmUrl)}
      <p style="font-size: 13px; color: #64748b;">This link expires in 2 hours. Your old email remains active until you confirm.</p>
    `
  });

  const result = await sendMail({
    to: newEmail,
    subject: 'Confirm your new email — Pan-African Scholars',
    html: confirmHtml
  });

  if (oldEmail && oldEmail !== newEmail) {
    const alertHtml = emailLayout({
      heading: 'Security Notice: Email Change Requested',
      bodyHtml: `
        <p style="margin-top: 0;">Hello ${escapeHtml(name || 'Scholar')},</p>
        <p>A request was made to change your sign-in email from <strong>${escapeHtml(oldEmail)}</strong> to <strong>${escapeHtml(newEmail)}</strong>.</p>
        <p>If this was you, simply confirm via the link sent to your new email. If you did not request this, please change your password immediately or contact <a href="mailto:${escapeHtml(DEFAULT_REPLY_TO)}">${escapeHtml(DEFAULT_REPLY_TO)}</a>.</p>
      `
    });
    sendMail({
      to: oldEmail,
      subject: 'Security Alert: Email change requested — Pan-African Scholars',
      html: alertHtml
    }).catch(() => {});
  }

  return result;
};
