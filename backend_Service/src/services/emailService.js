const nodemailer = require('nodemailer');

const RAW_CLIENT_URL = (
  process.env.CANONICAL_SITE_URL ||
  process.env.USER_CLIENT_URL ||
  'https://www.panafricanscholars.com'
).replace(/\/+$/, '');

const PUBLIC_SITE_URL =
  RAW_CLIENT_URL === 'https://panafricanscholars.com'
    ? 'https://www.panafricanscholars.com'
    : RAW_CLIENT_URL;

const DEFAULT_REPLY_TO = process.env.EMAIL_REPLY_TO || 'support@panafricanscholars.com';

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
      const resendFrom =
        process.env.EMAIL_FROM || 'Pan-African Scholars Awards <awards@mail.panafricanscholars.com>';
      const result = await sendViaResend({
        from: resendFrom,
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
      return { success: true, simulated: true };
    }

    const smtpFrom =
      process.env.EMAIL_FROM ||
      `"Pan-African Scholars Awards" <${process.env.SMTP_USER}>`;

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
    return { success: false, error: error.message };
  }
};

const emailHeader = (title) => `
  <div style="background: linear-gradient(135deg, #091e3a 0%, #1e3a8a 100%); padding: 36px 28px; border-radius: 16px 16px 0 0; text-align: center;">
    <div style="display: inline-block; background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.2); padding: 8px 18px; border-radius: 999px; margin-bottom: 14px;">
      <span style="color: #fbbf24; font-size: 11px; font-weight: 800; letter-spacing: 1.5px; text-transform: uppercase;">Pan-African Scholars Initiative</span>
    </div>
    <h1 style="color: #ffffff; font-size: 24px; font-weight: 900; margin: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;">
      ${escapeHtml(title)}
    </h1>
  </div>
`;

const emailFooter = () => `
  <div style="background: #f8fafc; padding: 24px; border-radius: 0 0 16px 16px; border-top: 1px solid #e2e8f0; text-align: center; font-size: 11px; color: #64748b; font-family: sans-serif;">
    <p style="margin: 0 0 6px;">Pan-African Scholars — Celebrating &amp; Elevating Academic Excellence Across Africa</p>
    <p style="margin: 0 0 6px;">Questions? Reply directly or contact <a href="mailto:${escapeHtml(DEFAULT_REPLY_TO)}" style="color: #2563eb; text-decoration: none;">${escapeHtml(DEFAULT_REPLY_TO)}</a></p>
    <p style="margin: 0;">Operated by Bluespectrum Innovative Limited • <a href="${PUBLIC_SITE_URL}" style="color: #2563eb; text-decoration: none;">www.panafricanscholars.com</a></p>
  </div>
`;

exports.sendWelcomeEmail = async ({ email, name, title }) => {
  const greeting = title && name ? `${title} ${name}` : (name || 'Esteemed Scholar');
  const html = `
    <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; box-shadow: 0 10px 25px rgba(0,0,0,0.05); overflow: hidden;">
      ${emailHeader('Welcome to Pan-African Scholars')}
      <div style="padding: 32px 28px; color: #1e293b; line-height: 1.6;">
        <h2 style="font-size: 18px; font-weight: 800; color: #0f172a; margin-top: 0;">Welcome, ${escapeHtml(greeting)}!</h2>
        <p style="font-size: 14px; color: #475569;">
          Your academic registration on the <strong>Pan-African Scholars Registry</strong> has been successfully created.
        </p>
        <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 12px; padding: 16px 20px; margin: 24px 0;">
          <h4 style="margin: 0 0 6px; color: #166534; font-size: 13px; font-weight: 700;">Verified Academic Profile Active</h4>
          <p style="margin: 0; font-size: 12px; color: #15803d;">
            You can now showcase research publications, index metrics, and submit nominations for official Pan-African Scholars Awards.
          </p>
        </div>
        <p style="font-size: 13px; color: #475569;">
          Visit your dashboard to complete all sections of your academic metrics and review active award tiers:
        </p>
        <div style="text-align: center; margin: 28px 0;">
          <a href="${PUBLIC_SITE_URL}/dashboard" style="background: #c93800; color: #ffffff; text-decoration: none; padding: 12px 28px; border-radius: 10px; font-size: 13px; font-weight: 700; display: inline-block;">
            Access Scholar Dashboard
          </a>
        </div>
      </div>
      ${emailFooter()}
    </div>
  `;

  return sendMail({
    to: email,
    subject: 'Welcome to Pan-African Scholars — Academic Excellence Registry',
    html
  });
};

exports.sendApplicationSubmittedEmail = async ({ email, name, awardTitle, tier, applicationId }) => {
  const html = `
    <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; box-shadow: 0 10px 25px rgba(0,0,0,0.05); overflow: hidden;">
      ${emailHeader('Nomination Dossier Received')}
      <div style="padding: 32px 28px; color: #1e293b; line-height: 1.6;">
        <h2 style="font-size: 18px; font-weight: 800; color: #0f172a; margin-top: 0;">Nomination Dossier Logged</h2>
        <p style="font-size: 14px; color: #475569;">
          Dear ${escapeHtml(name || 'Esteemed Colleague')}, your official nomination application for <strong>${escapeHtml(awardTitle)} (${escapeHtml(tier)} Tier)</strong> has been safely recorded.
        </p>
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px 20px; margin: 20px 0;">
          <div style="font-size: 12px; margin-bottom: 8px;"><span style="color: #64748b;">Dossier Reference ID:</span> <strong style="color: #0f172a;">AS-NOM-${escapeHtml(applicationId)}</strong></div>
          <div style="font-size: 12px; margin-bottom: 8px;"><span style="color: #64748b;">Award Tier:</span> <strong style="color: #2563eb;">${escapeHtml(tier)}</strong></div>
          <div style="font-size: 12px;"><span style="color: #64748b;">Current Status:</span> <span style="background: #dbeafe; color: #1e40af; font-weight: 700; padding: 2px 8px; border-radius: 6px; font-size: 11px;">SUBMITTED</span></div>
        </div>
        <p style="font-size: 13px; color: #475569;">
          Your submitted publications, citation spread, and doctoral supervisions are currently queued for evaluation by the Pan-African Scholars Academic Benchmark Committee.
        </p>
        <div style="text-align: center; margin: 28px 0;">
          <a href="${PUBLIC_SITE_URL}/dashboard" style="background: #c93800; color: #ffffff; text-decoration: none; padding: 12px 28px; border-radius: 10px; font-size: 13px; font-weight: 700; display: inline-block;">
            Track Status on Dashboard
          </a>
        </div>
      </div>
      ${emailFooter()}
    </div>
  `;

  return sendMail({
    to: email,
    subject: `[Pan-African Scholars] Nomination Received: ${awardTitle}`,
    html
  });
};

exports.sendApplicationVerdictEmail = async ({ email, name, awardTitle, tier, status, adminComments, scoreDetails }) => {
  let statusBadge = '';
  let statusTitle = '';
  let statusBg = '';

  if (status === 'APPROVED') {
    statusTitle = 'Nomination Verified & Approved';
    statusBg = '#f0fdf4';
    statusBadge = '<span style="background: #dcfce7; color: #166534; font-weight: 800; padding: 4px 12px; border-radius: 8px; font-size: 12px;">VERIFIED / APPROVED</span>';
  } else if (status === 'UNDER_REVIEW') {
    statusTitle = 'Nomination Under Committee Review';
    statusBg = '#fffbeb';
    statusBadge = '<span style="background: #fef3c7; color: #92400e; font-weight: 800; padding: 4px 12px; border-radius: 8px; font-size: 12px;">UNDER REVIEW</span>';
  } else {
    statusTitle = 'Nomination Review Update';
    statusBg = '#fff1f2';
    statusBadge = `<span style="background: #ffe4e6; color: #9f1239; font-weight: 800; padding: 4px 12px; border-radius: 8px; font-size: 12px;">${escapeHtml(status)}</span>`;
  }

  const html = `
    <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; box-shadow: 0 10px 25px rgba(0,0,0,0.05); overflow: hidden;">
      ${emailHeader(statusTitle)}
      <div style="padding: 32px 28px; color: #1e293b; line-height: 1.6;">
        <h2 style="font-size: 18px; font-weight: 800; color: #0f172a; margin-top: 0;">Dear ${escapeHtml(name || 'Colleague')},</h2>
        <p style="font-size: 14px; color: #475569;">
          The Pan-African Scholars Review Committee has reviewed your application for <strong>${escapeHtml(awardTitle)}</strong>.
        </p>

        <div style="background: ${statusBg}; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; margin: 20px 0; text-align: center;">
          <div style="margin-bottom: 10px;">${statusBadge}</div>
          <div style="font-size: 12px; color: #64748b;">Award Tier: <strong>${escapeHtml(tier)}</strong></div>
        </div>

        ${adminComments ? `
          <div style="background: #f8fafc; border-left: 4px solid #3b82f6; padding: 14px 18px; border-radius: 0 8px 8px 0; margin: 20px 0;">
            <div style="font-size: 11px; font-weight: 700; color: #64748b; text-transform: uppercase; margin-bottom: 4px;">Review Committee Remarks:</div>
            <div style="font-size: 13px; color: #1e293b; font-style: italic;">"${escapeHtml(adminComments)}"</div>
          </div>
        ` : ''}

        ${scoreDetails && scoreDetails.total_score ? `
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px 18px; margin: 20px 0;">
            <div style="font-size: 12px; font-weight: 700; color: #0f172a;">Jury Evaluation Score: <strong>${escapeHtml(scoreDetails.total_score)} / 100 pts</strong></div>
          </div>
        ` : ''}

        <div style="text-align: center; margin: 28px 0;">
          <a href="${PUBLIC_SITE_URL}/dashboard" style="background: #c93800; color: #ffffff; text-decoration: none; padding: 12px 28px; border-radius: 10px; font-size: 13px; font-weight: 700; display: inline-block;">
            View Detailed Evaluation
          </a>
        </div>
      </div>
      ${emailFooter()}
    </div>
  `;

  return sendMail({
    to: email,
    subject: `[Pan-African Scholars Review Verdict] ${awardTitle}: ${status}`,
    html
  });
};

exports.sendLaureateAwardEmail = async ({ email, name, awardTitle, tier, prizeAmount, citation, certificateCode }) => {
  const safeCode = certificateCode || 'AS-2027-0001';
  const verifyUrl = `${PUBLIC_SITE_URL}/verify/${encodeURIComponent(safeCode)}`;

  const html = `
    <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border: 2px solid #fbbf24; border-radius: 16px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; box-shadow: 0 15px 35px rgba(245, 158, 11, 0.15); overflow: hidden;">
      <div style="background: linear-gradient(135deg, #78350f 0%, #b45309 50%, #d97706 100%); padding: 40px 28px; text-align: center; color: #ffffff;">
        <div style="display: inline-block; background: rgba(0,0,0,0.25); border: 1px solid rgba(255,255,255,0.3); padding: 6px 18px; border-radius: 999px; margin-bottom: 12px;">
          <span style="color: #fef3c7; font-size: 11px; font-weight: 900; letter-spacing: 2px; text-transform: uppercase;">OFFICIAL LAUREATE DECLARATION</span>
        </div>
        <h1 style="font-size: 26px; font-weight: 900; margin: 0; letter-spacing: -0.5px;">Congratulations, Laureate!</h1>
        <p style="font-size: 14px; color: #fef3c7; margin: 8px 0 0;">Official Laureate of the Year 2027</p>
      </div>

      <div style="padding: 32px 28px; color: #1e293b; line-height: 1.6;">
        <h2 style="font-size: 20px; font-weight: 900; color: #0f172a; margin-top: 0; text-align: center;">${escapeHtml(name)}</h2>
        <p style="font-size: 14px; text-align: center; color: #475569; margin-bottom: 24px;">
          The Board of Trustees and Academic Review Directorate of <strong>Pan-African Scholars</strong> are profoundly honored to declare you as the Winner of:
        </p>

        <div style="background: #fffbeb; border: 1px solid #fde68a; border-radius: 14px; padding: 22px; margin: 20px 0; text-align: center;">
          <div style="font-size: 11px; font-weight: 800; color: #b45309; text-transform: uppercase; letter-spacing: 1px;">Conferred Award</div>
          <div style="font-size: 19px; font-weight: 900; color: #78350f; margin: 6px 0;">${escapeHtml(awardTitle)}</div>
          <div style="display: inline-block; background: #fef3c7; color: #92400e; font-weight: 800; padding: 3px 10px; border-radius: 6px; font-size: 11px; margin-top: 4px;">
            ${escapeHtml(tier)} Tier Laureate
          </div>
          ${prizeAmount ? `
            <div style="margin-top: 14px; font-size: 22px; font-weight: 900; color: #b45309;">
              ${escapeHtml(prizeAmount)} <span style="font-size: 12px; color: #166534; font-weight: 700;">Prize Conferred</span>
            </div>
          ` : ''}
        </div>

        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px; margin: 24px 0;">
          <div style="font-size: 11px; font-weight: 700; color: #b45309; text-transform: uppercase; margin-bottom: 6px;">Executive Conferred Citation:</div>
          <p style="font-size: 13px; color: #334155; font-style: italic; margin: 0; line-height: 1.6;">
            "${escapeHtml(citation || 'Selected in recognition of pioneering academic contributions, continental research leadership, and profound human capacity building across Africa.')}"
          </p>
        </div>

        <div style="border-top: 1px dashed #cbd5e1; padding-top: 16px; margin-top: 24px; text-align: center; font-size: 12px; color: #64748b;">
          Certificate Verification Code: <strong style="color: #0f172a; font-family: monospace; font-size: 13px;">${escapeHtml(safeCode)}</strong>
        </div>

        <div style="text-align: center; margin: 28px 0;">
          <a href="${verifyUrl}" style="background: linear-gradient(to right, #d97706, #b45309); color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 10px; font-size: 13px; font-weight: 800; display: inline-block; box-shadow: 0 4px 12px rgba(180, 83, 9, 0.3);">
            Verify Laureate Certificate Online
          </a>
        </div>
      </div>
      ${emailFooter()}
    </div>
  `;

  return sendMail({
    to: email,
    subject: `Official Laureate Announcement: ${awardTitle} — Pan-African Scholars 2027`,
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
  const html = `
    <div style="max-width: 600px; margin: 0 auto; font-family: 'Segoe UI', Arial, sans-serif; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.05);">
      ${emailHeader('Confidential Peer Endorsement Request')}
      <div style="padding: 32px 28px; color: #1e293b;">
        <p style="font-size: 15px; line-height: 1.6; margin-top: 0;">
          Dear <strong>${escapeHtml(refereeName || 'Distinguished Scholar')}</strong>,
        </p>
        <p style="font-size: 14px; line-height: 1.6; color: #475569;">
          You have been nominated by <strong>${escapeHtml(candidateName)}</strong> as a confidential academic referee for the <strong>${escapeHtml(awardTitle || 'Pan-African Scholars Continental Honors')}</strong>.
        </p>

        <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 12px; padding: 20px; margin: 24px 0;">
          <div style="font-size: 11px; font-weight: 800; color: #1e3a8a; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 8px;">Candidate Nomination Dossier:</div>
          <div style="font-size: 15px; font-weight: 700; color: #0f172a;">${escapeHtml(candidateName)}</div>
          <div style="font-size: 13px; color: #64748b; margin-top: 4px;">${escapeHtml(candidateInstitution || 'African Academic Institution')}</div>
          <div style="font-size: 13px; color: #2563eb; font-weight: 600; margin-top: 8px;">Award: ${escapeHtml(awardTitle)}</div>
        </div>

        <p style="font-size: 13px; color: #64748b; line-height: 1.6;">
          Your expert evaluation provides the Continental Academic Jury with vital insight regarding the candidate's scientific rigor, originality, and leadership impact across Africa. All submissions are treated in strict confidence.
        </p>

        <div style="text-align: center; margin: 32px 0;">
          <a href="${escapeHtml(endorsementUrl)}" style="background: #1e3a8a; color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 10px; font-size: 14px; font-weight: 700; display: inline-block; box-shadow: 0 4px 14px rgba(30, 58, 138, 0.3);">
            Access Confidential Endorsement Portal
          </a>
        </div>

        <p style="font-size: 12px; color: #64748b; text-align: center; margin-bottom: 0;">
          No account registration is required. You may directly complete the evaluation or upload a letterhead recommendation.
        </p>
      </div>
      ${emailFooter()}
    </div>
  `;

  return sendMail({
    to: refereeEmail,
    subject: `Confidential Academic Endorsement Request: ${candidateName} — Pan-African Scholars 2027`,
    html
  });
};
