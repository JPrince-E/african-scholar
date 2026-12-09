const express = require('express');
const router = express.Router();
const authMiddleware = require('../middlewares/authMiddleware');
const roleGuard = require('../middlewares/roleMiddleware');
const notificationController = require('../controllers/notificationController');

// Authenticated user notification inbox endpoints
router.get('/', authMiddleware, notificationController.getNotifications);
router.put('/:id/read', authMiddleware, notificationController.markAsRead);
router.post('/read-all', authMiddleware, notificationController.markAllAsRead);

// Admin broadcast & management endpoints
router.get('/admin/all', authMiddleware, roleGuard(['SUPER_ADMIN', 'REVIEWER']), notificationController.getAllNotificationsAdmin);
router.post('/admin/create', authMiddleware, roleGuard(['SUPER_ADMIN', 'REVIEWER']), notificationController.createNotification);
router.delete('/admin/:id', authMiddleware, roleGuard(['SUPER_ADMIN', 'REVIEWER']), notificationController.deleteNotification);

module.exports = router;
