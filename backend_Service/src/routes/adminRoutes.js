const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const authMiddleware = require('../middlewares/authMiddleware');
const roleGuard = require('../middlewares/roleMiddleware');

// All routes here require ADMIN authentication
router.use(authMiddleware);
router.use(roleGuard(['SUPER_ADMIN', 'REVIEWER', 'SUPPORT', 'AD_MANAGER']));

// Analytics
router.get('/analytics', roleGuard(['SUPER_ADMIN', 'REVIEWER', 'SUPPORT', 'AD_MANAGER'], 'can_view_analytics'), adminController.getAnalytics);

// Applications review & management (Support & Ad Managers cannot review or declare winners unless delegated)
router.get('/applications', roleGuard(['SUPER_ADMIN', 'REVIEWER'], 'can_review_applications'), adminController.getAllApplications);
router.get('/applications/:id', roleGuard(['SUPER_ADMIN', 'REVIEWER'], 'can_review_applications'), adminController.getApplicationById);
router.put('/applications/:id/review', roleGuard(['SUPER_ADMIN', 'REVIEWER'], 'can_review_applications'), adminController.reviewApplication);
router.put('/applications/:id/winner', roleGuard(['SUPER_ADMIN'], 'can_declare_winners'), adminController.declareWinner);

module.exports = router;
