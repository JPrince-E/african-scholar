const express = require('express');
const router = express.Router();
const contactController = require('../controllers/contactController');
const { createRateLimiter } = require('../middlewares/rateLimiter');

const contactLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  keyPrefix: 'contact_submit',
  message: 'Too many contact messages sent. Please wait 15 minutes and try again.'
});

router.post('/', contactLimiter, contactController.submitContactForm);

module.exports = router;
