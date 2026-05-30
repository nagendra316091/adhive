const router = require('express').Router();
const c = require('../controllers/adminController');
const a = require('../controllers/analyticsController');
const v = require('../controllers/verificationController');
const { protect, requireRole } = require('../middleware/auth');

// Creator-side verification: open to logged-in creators, not admin-gated.
// Mounted FIRST so the catch-all router.use(requireRole('admin')) below
// doesn't reject them.
router.post('/verification/submit', protect, v.submit);
router.get('/verification/me', protect, v.mine);

// Everything below is admin-only
router.use(protect, requireRole('admin'));

// Stats (legacy) + analytics suite
router.get('/stats', c.stats);
router.get('/analytics/overview', a.overview);
router.get('/analytics/gmv', a.gmv);
router.get('/analytics/mrr', a.mrr);
router.get('/analytics/signups', a.signups);
router.get('/analytics/top-creators', a.topCreators);
router.get('/analytics/top-categories', a.topCategories);
router.get('/analytics/take-rate', a.takeRate);
router.get('/analytics/refund-rate', a.refundRate);
router.get('/analytics/active', a.active);

// Users
router.get('/users', c.listUsers);
router.patch('/users/:id/ban', c.toggleBan);
router.patch('/users/:id/verified', c.toggleVerified);

// Legacy ad moderation (kept for backwards compat)
router.get('/ads/pending', c.pendingAds);
router.patch('/ads/:id/moderate', c.moderateAd);

// Generic moderation queues — kind = 'prompt' | 'pack' | 'ad'
router.get('/moderation/:kind/pending', c.listPending);
router.patch('/moderation/:kind/:id/moderate', c.moderate);
router.post('/moderation/:kind/bulk', c.moderateBulk);
router.patch('/moderation/:kind/:id/featured', c.toggleFeatured);

// Verification queue (creator KYC)
router.get('/verification', c.listVerifications);
router.patch('/verification/:id/review', c.reviewVerification);

// Audit log
router.get('/audit-log', c.auditLog);

router.get('/transactions', c.allTransactions);

// Real-time dashboard initial snapshot
router.get('/live/snapshot', c.liveSnapshot);

module.exports = router;
