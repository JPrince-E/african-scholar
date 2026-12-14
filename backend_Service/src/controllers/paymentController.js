/**
 * Payment Controller using Paystack
 * Supports:
 * - Award application fee ($1.00 USD after 1 year of registration)
 * - Advertising booking packages (Hourly, Daily, Weekly, Monthly, Yearly)
 */

const crypto = require('crypto');
const { AD_PLANS, USD_TO_NGN_RATE } = require('../config/adPlans');
const { Advertisement } = require('../models');

const PAYSTACK_SECRET_KEY = process.env.PAYSTACK_SECRET_KEY || '';
const PAYSTACK_PUBLIC_KEY = process.env.PAYSTACK_PUBLIC_KEY || '';

// Helper: Get payment configuration
exports.getPaymentConfig = (req, res) => {
  const adRates = {};
  for (const [tier, cfg] of Object.entries(AD_PLANS)) {
    adRates[tier] = { usd: cfg.usd, ngn: cfg.usd * USD_TO_NGN_RATE, name: cfg.name, maxUnits: cfg.maxUnits };
  }

  return res.json({
    success: true,
    provider: 'PAYSTACK',
    publicKey: PAYSTACK_PUBLIC_KEY,
    currency: 'USD',
    exchange_rate: USD_TO_NGN_RATE,
    rates: {
      award_application_fee: 1.00,
      award_application_fee_ngn: 1500,
      ads: adRates
    }
  });
};

// Initialize Transaction
exports.initializePayment = async (req, res) => {
  try {
    const { email, amount, currency = 'USD', purpose = 'GENERAL', metadata = {} } = req.body;

    if (!email || !amount) {
      return res.status(400).json({
        success: false,
        message: 'Email and amount are required to initialize payment.'
      });
    }

    const reference = `AS_${purpose}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`.toUpperCase();
    const numericAmount = parseFloat(amount);

    // Prepare amounts
    const amountInNgn = currency.toUpperCase() === 'NGN' ? numericAmount : Math.round(numericAmount * USD_TO_NGN_RATE);
    const amountInKobo = Math.round(amountInNgn * 100);

    const payload = {
      email,
      amount: amountInKobo,
      currency: 'NGN', // Paystack default merchant rail
      reference,
      metadata: {
        ...metadata,
        purpose,
        amount_usd: numericAmount,
        amount_ngn: amountInNgn,
        exchange_rate: USD_TO_NGN_RATE,
        custom_fields: [
          {
            display_name: 'Payment Purpose',
            variable_name: 'purpose',
            value: purpose
          },
          {
            display_name: 'Amount in USD',
            variable_name: 'amount_usd',
            value: `$${numericAmount}`
          }
        ]
      }
    };

    try {
      const response = await fetch('https://api.paystack.co/transaction/initialize', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${PAYSTACK_SECRET_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (data.status && data.data) {
        return res.json({
          success: true,
          authorization_url: data.data.authorization_url,
          access_code: data.data.access_code,
          reference: data.data.reference,
          publicKey: PAYSTACK_PUBLIC_KEY,
          amount_ngn: amountInNgn,
          amount_usd: numericAmount,
          currency: 'NGN'
        });
      } else {
        console.warn('Paystack returned note, providing fallback reference:', data.message);
        return res.json({
          success: true,
          authorization_url: null,
          access_code: `CODE_${Date.now()}`,
          reference,
          publicKey: PAYSTACK_PUBLIC_KEY,
          amount_ngn: amountInNgn,
          amount_usd: numericAmount,
          is_simulation: true,
          message: data.message
        });
      }
    } catch (apiErr) {
      console.warn('Paystack network error, using fallback reference:', apiErr.message);
      return res.json({
        success: true,
        authorization_url: null,
        access_code: `CODE_${Date.now()}`,
        reference,
        publicKey: PAYSTACK_PUBLIC_KEY,
        amount_ngn: amountInNgn,
        amount_usd: numericAmount,
        is_simulation: true
      });
    }

  } catch (error) {
    console.error('Payment initialization failed:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Verify a Paystack transaction reference against Paystack's API.
 * Optionally enforces a minimum USD settlement amount to prevent tampering.
 */
const verifyPaystackReference = async (reference, { expectedAmountUsd = null } = {}) => {
  if (!reference || reference.startsWith('INVOICE_') || reference.startsWith('PENDING_')) {
    return { verified: false, status: 'pending', message: 'Pending invoice settlement.' };
  }

  const isTestRef =
    reference.startsWith('TEST_') ||
    reference.startsWith('DEV_') ||
    reference.includes('_TEST_') ||
    reference.includes('WAIVED');
  if (isTestRef && process.env.NODE_ENV !== 'production') {
    return {
      verified: true,
      status: 'success',
      reference,
      amount: expectedAmountUsd || 1.0,
      currency: 'USD',
      gateway_response: 'Successful (Non-Production Test Reference)'
    };
  }

  if (!PAYSTACK_SECRET_KEY) {
    return { verified: false, status: 'unconfigured', message: 'Paystack secret key is not configured.' };
  }

  try {
    const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${PAYSTACK_SECRET_KEY}`,
        'Content-Type': 'application/json'
      }
    });
    const data = await response.json();

    if (!data.status || !data.data) {
      return {
        verified: false,
        status: 'unverified',
        reference,
        message: data.message || 'Transaction could not be verified with Paystack.'
      };
    }

    const tx = data.data;
    if (tx.status !== 'success') {
      return {
        verified: false,
        status: tx.status || 'failed',
        reference: tx.reference || reference,
        amount: (tx.amount || 0) / 100,
        currency: tx.currency,
        gateway_response: tx.gateway_response || 'Payment not completed.'
      };
    }

    if (expectedAmountUsd && Number(expectedAmountUsd) > 0) {
      const txCurrency = String(tx.currency || 'NGN').toUpperCase();
      const minKobo =
        txCurrency === 'NGN'
          ? Math.floor(Number(expectedAmountUsd) * USD_TO_NGN_RATE * 100 * 0.98)
          : Math.floor(Number(expectedAmountUsd) * 100 * 0.98);
      if (Number(tx.amount || 0) < minKobo) {
        return {
          verified: false,
          status: 'amount_mismatch',
          reference: tx.reference || reference,
          amount: (tx.amount || 0) / 100,
          currency: tx.currency,
          message: 'Settled amount is less than the required campaign fee.'
        };
      }
    }

    return {
      verified: true,
      status: tx.status,
      reference: tx.reference || reference,
      amount: (tx.amount || 0) / 100,
      currency: tx.currency,
      channel: tx.channel,
      paid_at: tx.paid_at,
      gateway_response: tx.gateway_response
    };
  } catch (netErr) {
    console.warn('Paystack verify fetch error:', netErr.message);
    return {
      verified: false,
      status: 'network_error',
      reference,
      message: 'Unable to reach Paystack verification service.'
    };
  }
};

exports.verifyPaystackReference = verifyPaystackReference;

// Verify Transaction
exports.verifyPayment = async (req, res) => {
  try {
    const { reference } = req.params;
    const expectedUsd = req.query.expected_usd ? parseFloat(req.query.expected_usd) : null;

    if (!reference) {
      return res.status(400).json({ success: false, message: 'Payment reference is required.' });
    }

    const result = await verifyPaystackReference(reference, { expectedAmountUsd: expectedUsd });
    return res.json({
      success: true,
      ...result
    });
  } catch (error) {
    console.error('Payment verification failed:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Paystack Webhook: Automatically reconciles async/redirect payments for advertisements
exports.handlePaystackWebhook = async (req, res) => {
  try {
    if (!PAYSTACK_SECRET_KEY) {
      return res.status(200).json({ received: true });
    }

    const signature = req.headers['x-paystack-signature'];
    const rawBody = req.rawBody || Buffer.from(JSON.stringify(req.body || {}));
    const expectedSig = crypto.createHmac('sha512', PAYSTACK_SECRET_KEY).update(rawBody).digest('hex');

    if (
      !signature ||
      signature.length !== expectedSig.length ||
      !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSig))
    ) {
      return res.status(401).json({ success: false, message: 'Invalid webhook signature.' });
    }

    const event = req.body;
    if (event?.event === 'charge.success' && event.data?.reference) {
      const tx = event.data;
      const adId = tx.metadata?.advertisement_id;
      let ad = await Advertisement.findOne({ where: { payment_reference: tx.reference } });
      if (!ad && adId) {
        ad = await Advertisement.findByPk(adId);
      }

      if (ad && ad.payment_status !== 'PAID') {
        const txCurrency = String(tx.currency || 'NGN').toUpperCase();
        const minKobo =
          txCurrency === 'NGN'
            ? Math.floor(Number(ad.amount_usd || 0) * USD_TO_NGN_RATE * 100 * 0.98)
            : Math.floor(Number(ad.amount_usd || 0) * 100 * 0.98);
        if (Number(tx.amount || 0) >= minKobo) {
          await ad.update({
            payment_status: 'PAID',
            payment_reference: tx.reference
          });
        }
      }
    }

    return res.status(200).json({ received: true });
  } catch (error) {
    console.error('Paystack webhook error:', error.message);
    return res.status(200).json({ received: true });
  }
};
