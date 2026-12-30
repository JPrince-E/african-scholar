const express = require('express');
const router = express.Router();
const initiativeController = require('../controllers/initiativeController');
const authMiddleware = require('../middlewares/authMiddleware');
const roleGuard = require('../middlewares/roleMiddleware');

// Public list of initiatives
router.get('/', initiativeController.listPublicInitiatives);

// Admin management routes
router.get('/admin/all', authMiddleware, roleGuard(['SUPER_ADMIN', 'REVIEWER']), initiativeController.listAdminInitiatives);
router.post('/admin/create', authMiddleware, roleGuard(['SUPER_ADMIN']), initiativeController.createInitiative);
router.put('/admin/:id', authMiddleware, roleGuard(['SUPER_ADMIN']), initiativeController.updateInitiative);

module.exports = router;
