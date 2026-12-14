const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const { createRateLimiter } = require('../middlewares/rateLimiter');

const initPaymentLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  keyPrefix: 'pay_init',
  message: 'Too many payment requests. Please wait 15 minutes and try again.'
});
const verifyPaymentLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  keyPrefix: 'pay_verify',
  message: 'Too many verification attempts. Please wait a few minutes.'
});

router.get('/config', paymentController.getPaymentConfig);
router.post('/initialize', initPaymentLimiter, paymentController.initializePayment);
router.get('/verify/:reference', verifyPaymentLimiter, paymentController.verifyPayment);
router.post('/webhook', paymentController.handlePaystackWebhook);

module.exports = router;
