const express = require('express');
const router = express.Router();
const juryController = require('../controllers/juryController');
const authMiddleware = require('../middlewares/authMiddleware');
const roleGuard = require('../middlewares/roleMiddleware');

router.use(authMiddleware);
router.use(roleGuard(['SUPER_ADMIN', 'REVIEWER']));

router.post('/application/:applicationId', juryController.submitJuryReview);
router.get('/application/:applicationId', juryController.getApplicationJuryReviews);

module.exports = router;
