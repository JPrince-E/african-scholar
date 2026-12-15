const express = require('express');
const router = express.Router();
const profileController = require('../controllers/profileController');
const authMiddleware = require('../middlewares/authMiddleware');
const roleGuard = require('../middlewares/roleMiddleware');

// Public directory & filters
router.get('/directory', profileController.getPublicDirectory);
router.get('/directory-sheet', profileController.getDirectorySheet);
router.get('/filter-options', profileController.getFilterOptions);
router.get('/external-universities', profileController.getExternalUniversities);
router.get('/:id/avatar', profileController.getScholarAvatar);
router.get('/:id', profileController.getScholarById);

// Protected routes (Scholar profile management)
router.get('/me/profile', authMiddleware, roleGuard(['SCHOLAR', 'SUPER_ADMIN']), profileController.getMyProfile);
router.post('/me/profile', authMiddleware, roleGuard(['SCHOLAR', 'SUPER_ADMIN']), profileController.upsertProfile);
router.put('/me/profile', authMiddleware, roleGuard(['SCHOLAR', 'SUPER_ADMIN']), profileController.upsertProfile);

module.exports = router;
