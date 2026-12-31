const emailService = require('../services/emailService');
const { saveInquiry } = require('../utils/inquiriesStore');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX = 5;
const rateBuckets = new Map();

const isRateLimited = (ip) => {
  const key = ip || 'unknown';
  const now = Date.now();
  const recent = (rateBuckets.get(key) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX) {
    rateBuckets.set(key, recent);
    return true;
  }
  recent.push(now);
  rateBuckets.set(key, recent);
  if (rateBuckets.size > 500) {
    const oldest = rateBuckets.keys().next().value;
    rateBuckets.delete(oldest);
  }
  return false;
};

exports.submitContactForm = async (req, res) => {
  try {
    const { name, email, category, subject, message, website } = req.body || {};

    // Honeypot field for bots
    if (website && String(website).trim() !== '') {
      return res.json({ success: true, message: 'Message received.' });
    }

    const clientIp = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip;
    if (isRateLimited(clientIp)) {
      return res.status(429).json({
        success: false,
        message: 'Too many messages sent recently. Please try again in a few minutes.'
      });
    }

    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanCategory = typeof category === 'string' ? category.trim() : 'General Inquiry';
    const cleanSubject = typeof subject === 'string' ? subject.trim() : '';
    const cleanMessage = typeof message === 'string' ? message.trim() : '';

    if (!cleanName || cleanName.length > 120) {
      return res.status(400).json({ success: false, message: 'Please enter your name (max 120 characters).' });
    }
    if (!EMAIL_REGEX.test(cleanEmail) || cleanEmail.length > 200) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    }
    if (!cleanMessage || cleanMessage.length < 10 || cleanMessage.length > 5000) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a message between 10 and 5,000 characters.'
      });
    }

    const delivery = await emailService.sendContactInquiryEmail({
      name: cleanName,
      email: cleanEmail,
      category: cleanCategory,
      subject: cleanSubject,
      message: cleanMessage
    });

    if (!delivery.success) {
      return res.status(502).json({
        success: false,
        message: 'Could not deliver your message right now. Please email support@panafricanscholars.com directly.'
      });
    }

    emailService.sendContactAcknowledgementEmail({
      name: cleanName,
      email: cleanEmail,
      subject: cleanSubject
    }).catch(() => {});

    saveInquiry({
      type: 'CONTACT',
      name: cleanName,
      email: cleanEmail,
      subject: cleanSubject || cleanCategory,
      message: cleanMessage
    }).catch(() => {});

    return res.status(201).json({
      success: true,
      message: 'Your message has been sent. We also emailed a confirmation copy to you.'
    });
  } catch (error) {
    console.error('Contact submission error:', error);
    return res.status(500).json({ success: false, message: 'Failed to send message.' });
  }
};
