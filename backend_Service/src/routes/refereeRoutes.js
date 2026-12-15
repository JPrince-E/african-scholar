const express = require('express');
const router = express.Router();
const refereeController = require('../controllers/refereeController');
const authMiddleware = require('../middlewares/authMiddleware');

// Public referee endorsement endpoints (token-gated)
router.get('/endorse/:token', refereeController.getEndorsementByToken);
router.post('/endorse/:token', refereeController.submitEndorsement);

// Protected application referee management (owner or reviewer/admin only)
router.post('/application/:applicationId/invite', authMiddleware, refereeController.inviteReferee);
router.post('/application/:applicationId/remind', authMiddleware, refereeController.remindReferee);
router.get('/application/:applicationId', authMiddleware, refereeController.getApplicationReferees);

module.exports = router;
