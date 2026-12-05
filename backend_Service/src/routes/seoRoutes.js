const express = require('express');
const router = express.Router();
const seoController = require('../controllers/seoController');

router.get('/sitemap.xml', seoController.getSitemapXml);
router.get('/llms.txt', seoController.getLlmsTxt);
router.get('/llms-full.txt', seoController.getLlmsFullTxt);
router.get('/indexnow-key.txt', seoController.getIndexNowKey);
router.get('/hubs', seoController.getHubIndex);
router.get('/hub/:type/:slug', seoController.getHubDetail);
router.get('/render', seoController.renderForCrawler);

module.exports = router;
