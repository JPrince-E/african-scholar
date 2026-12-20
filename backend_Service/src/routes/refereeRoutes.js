const express = require('express');
const router = express.Router();
const refereeController = require('../controllers/refereeController');
const authMiddleware = require('../middlewares/authMiddleware');
const { createRateLimiter } = require('../middlewares/rateLimiter');

const refereeEmailLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 15,
  keyPrefix: 'referee_email',
  message: 'Too many referee email requests. Please wait an hour before trying again.'
});

// Public referee endorsement endpoints (token-gated)
router.get('/endorse/:token', refereeController.getEndorsementByToken);
router.post('/endorse/:token', refereeController.submitEndorsement);

// Protected application referee management (owner or reviewer/admin only)
router.post('/application/:applicationId/invite', authMiddleware, refereeEmailLimiter, refereeController.inviteReferee);
router.post('/application/:applicationId/remind', authMiddleware, refereeEmailLimiter, refereeController.remindReferee);
router.get('/application/:applicationId', authMiddleware, refereeController.getApplicationReferees);

module.exports = router;
