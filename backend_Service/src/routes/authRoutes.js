const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const authMiddleware = require('../middlewares/authMiddleware');
const { createRateLimiter } = require('../middlewares/rateLimiter');

const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  keyPrefix: 'auth_login',
  message: 'Too many login attempts. Please wait 15 minutes and try again.'
});
const registerLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 10,
  keyPrefix: 'auth_register',
  message: 'Too many registration attempts from this IP. Please try again later.'
});
const resetLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  keyPrefix: 'auth_reset',
  message: 'Too many password reset requests. Please wait 15 minutes and try again.'
});

router.post('/register', registerLimiter, authController.register);
router.post('/login', loginLimiter, authController.login);
router.post('/verify-email', authController.verifyEmail);
router.post('/resend-verification', resetLimiter, authController.resendVerification);
router.post('/fix-unverified-email', resetLimiter, authController.fixUnverifiedEmail);
router.post('/change-email-request', authMiddleware, authController.requestEmailChange);
router.post('/confirm-email-change', authController.confirmEmailChange);
router.post('/forgot-password', resetLimiter, authController.forgotPassword);
router.post('/reset-password', resetLimiter, authController.resetPassword);
router.get('/me', authMiddleware, authController.getMe);
router.post('/change-password', authMiddleware, authController.changePassword);
router.post('/avatar', authMiddleware, authController.uploadAvatar);
router.get('/avatar/:id', authController.getUserAvatar);

module.exports = router;
