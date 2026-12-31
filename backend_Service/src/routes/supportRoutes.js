const express = require('express');
const router = express.Router();
const supportController = require('../controllers/supportController');
const authMiddleware = require('../middlewares/authMiddleware');
const roleGuard = require('../middlewares/roleMiddleware');

router.use(authMiddleware);

// Support Team routes (SUPER_ADMIN, SUPPORT, or delegated can_manage_support)
router.get('/users', roleGuard(['SUPER_ADMIN', 'SUPPORT'], 'can_manage_support'), supportController.searchUsers);
router.post('/users/:id/resend-verification', roleGuard(['SUPER_ADMIN', 'SUPPORT'], 'can_manage_support'), supportController.resendVerification);
router.put('/users/:id/verify-email', roleGuard(['SUPER_ADMIN', 'SUPPORT'], 'can_manage_support'), supportController.manualVerifyEmail);
router.put('/users/:id/email', roleGuard(['SUPER_ADMIN', 'SUPPORT'], 'can_manage_support'), supportController.updateUserEmail);
router.post('/users/:id/reset-password', roleGuard(['SUPER_ADMIN', 'SUPPORT'], 'can_manage_support'), supportController.sendPasswordReset);
router.post('/users/:id/revoke-sessions', roleGuard(['SUPER_ADMIN', 'SUPPORT'], 'can_manage_support'), supportController.revokeUserSessions);
router.put('/users/:id/profile', roleGuard(['SUPER_ADMIN', 'SUPPORT'], 'can_manage_support'), supportController.updateUserProfile);
router.get('/users/:id/payments', roleGuard(['SUPER_ADMIN', 'SUPPORT'], 'can_manage_support'), supportController.getUserPaymentsAndApps);
router.post('/applications/:appId/resend-referee', roleGuard(['SUPER_ADMIN', 'SUPPORT', 'REVIEWER'], 'can_manage_support'), supportController.resendRefereeInvite);
router.post('/applications/:appId/replace-referee', roleGuard(['SUPER_ADMIN', 'SUPPORT'], 'can_manage_support'), supportController.replaceOrAddReferee);
router.post('/payments/reverify', roleGuard(['SUPER_ADMIN', 'SUPPORT'], 'can_manage_support'), supportController.reverifyPayment);
router.get('/inquiries', roleGuard(['SUPER_ADMIN', 'SUPPORT', 'AD_MANAGER'], 'can_manage_support'), supportController.listInquiries);
router.put('/inquiries/:id', roleGuard(['SUPER_ADMIN', 'SUPPORT', 'AD_MANAGER'], 'can_manage_support'), supportController.updateInquiry);
router.post('/inquiries/:id/reply', roleGuard(['SUPER_ADMIN', 'SUPPORT', 'AD_MANAGER'], 'can_manage_support'), supportController.replyToInquiry);
router.get('/audit-logs', roleGuard(['SUPER_ADMIN', 'SUPPORT'], 'can_manage_support'), supportController.getAuditLogs);

// Super Admin Team & Role Delegation routes
router.get('/admins', roleGuard(['SUPER_ADMIN']), supportController.listAdmins);
router.post('/admins', roleGuard(['SUPER_ADMIN']), supportController.createOrAssignAdmin);
router.put('/admins/:id', roleGuard(['SUPER_ADMIN']), supportController.updateAdminRole);
router.delete('/admins/:id', roleGuard(['SUPER_ADMIN']), supportController.removeAdminRole);

module.exports = router;
