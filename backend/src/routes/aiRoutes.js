const router = require('express').Router();
const c = require('../controllers/aiController');
const { protect } = require('../middleware/auth');
const { checkQuota } = require('../middleware/aiQuota');

// Text endpoints — share the "copy" quota bucket
router.post('/copy',    protect, checkQuota('copy'),    c.generateCopy);
router.post('/caption', protect, checkQuota('caption'), c.generateCaption);
router.post('/script',  protect, checkQuota('script'),  c.generateScript);
router.post('/enhance', protect, checkQuota('enhance'), c.enhancePrompt);

// Streaming text (SSE) — shares the same quota
router.post('/stream', protect, checkQuota('copy'), c.streamText);

// Image — own quota bucket (more expensive)
router.post('/image', protect, checkQuota('image'), c.generateImage);

// Usage + history (no quota check needed)
router.get('/usage',   protect, c.myUsage);
router.get('/history', protect, c.myHistory);

module.exports = router;
