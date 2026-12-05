const express = require('express');
const router = express.Router();
const seoController = require('../controllers/seoController');

router.get('/sitemap.xml', seoController.getSitemapXml);
router.get('/llms.txt', seoController.getLlmsTxt);
router.get('/render', seoController.renderForCrawler);

module.exports = router;
