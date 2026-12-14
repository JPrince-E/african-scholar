const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');

router.get('/config', paymentController.getPaymentConfig);
router.post('/initialize', paymentController.initializePayment);
router.get('/verify/:reference', paymentController.verifyPayment);
router.post('/webhook', paymentController.handlePaystackWebhook);

module.exports = router;
