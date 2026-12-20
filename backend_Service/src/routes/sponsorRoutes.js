const express = require('express');
const router = express.Router();
const sponsorController = require('../controllers/sponsorController');
const authMiddleware = require('../middlewares/authMiddleware');
const roleGuard = require('../middlewares/roleMiddleware');
const { createRateLimiter } = require('../middlewares/rateLimiter');

const sponsorInquiryLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  keyPrefix: 'sponsor_inquire',
  message: 'Too many sponsorship inquiries submitted. Please wait 15 minutes and try again.'
});

// Public
router.get('/', sponsorController.getActiveSponsors);
router.post('/inquire', sponsorInquiryLimiter, sponsorController.submitAdInquiry);

// Admin
router.get('/all', authMiddleware, roleGuard(['SUPER_ADMIN']), sponsorController.getAllSponsors);
router.post('/', authMiddleware, roleGuard(['SUPER_ADMIN']), sponsorController.createSponsor);
router.put('/:id', authMiddleware, roleGuard(['SUPER_ADMIN']), sponsorController.updateSponsor);
router.delete('/:id', authMiddleware, roleGuard(['SUPER_ADMIN']), sponsorController.deleteSponsor);

module.exports = router;
