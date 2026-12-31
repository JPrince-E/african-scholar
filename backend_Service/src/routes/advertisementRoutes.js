const express = require('express');
const router = express.Router();
const advertisementController = require('../controllers/advertisementController');
const authMiddleware = require('../middlewares/authMiddleware');
const roleGuard = require('../middlewares/roleMiddleware');
const upload = require('../middlewares/upload');
const { createRateLimiter } = require('../middlewares/rateLimiter');

const adApplyLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 15,
  keyPrefix: 'ad_apply',
  message: 'Too many campaign submissions. Please try again later.'
});
const adUploadLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 20,
  keyPrefix: 'ad_upload',
  message: 'Too many banner uploads. Please try again later.'
});
const adVerifyPaymentLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  keyPrefix: 'ad_verify_pay',
  message: 'Too many payment verification requests. Please wait a few minutes.'
});

// Public
router.get('/plans', advertisementController.getPlans);
router.get('/active', advertisementController.getActiveAds);
router.get('/track', advertisementController.trackCampaign);
router.get('/mine', authMiddleware, advertisementController.getMyAds);
router.post('/upload-banner', adUploadLimiter, upload.single('file'), advertisementController.uploadBanner);
router.post('/apply', adApplyLimiter, advertisementController.applyForAd);
router.post('/:id/verify-payment', adVerifyPaymentLimiter, advertisementController.verifyAdPayment);
router.post('/:id/click', advertisementController.recordClick);
router.post('/:id/impression', advertisementController.recordImpression);

// Admin
router.get('/admin/all', authMiddleware, roleGuard(['SUPER_ADMIN', 'AD_MANAGER'], 'can_manage_ads'), advertisementController.getAllAdsAdmin);
router.post('/admin/create', authMiddleware, roleGuard(['SUPER_ADMIN', 'AD_MANAGER'], 'can_manage_ads'), advertisementController.createAdAdmin);
router.put('/admin/:id/approve', authMiddleware, roleGuard(['SUPER_ADMIN', 'AD_MANAGER'], 'can_manage_ads'), advertisementController.approveAdAdmin);
router.put('/admin/:id/reject', authMiddleware, roleGuard(['SUPER_ADMIN', 'AD_MANAGER'], 'can_manage_ads'), advertisementController.rejectAdAdmin);
router.put('/admin/:id/toggle', authMiddleware, roleGuard(['SUPER_ADMIN', 'AD_MANAGER'], 'can_manage_ads'), advertisementController.toggleAdStatusAdmin);
router.delete('/admin/:id', authMiddleware, roleGuard(['SUPER_ADMIN', 'AD_MANAGER'], 'can_manage_ads'), advertisementController.deleteAdAdmin);

module.exports = router;
