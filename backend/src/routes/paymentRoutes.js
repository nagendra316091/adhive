const router = require('express').Router();
const c = require('../controllers/paymentController');
const payouts = require('../controllers/payoutController');
const invoices = require('../controllers/invoiceController');
const { protect, requireRole, optionalAuth } = require('../middleware/auth');

// Stripe Checkout (existing)
router.post('/checkout', protect, c.createCheckoutSession);
router.post('/checkout-prompt', protect, c.createPromptCheckoutSession);
router.post('/checkout-pack', protect, c.createPackCheckoutSession);
router.post('/subscribe', protect, c.createSubscriptionSession);

// Razorpay flow (Phase 7) — modal-based; client opens key+orderId, then
// POSTs the callback payload to /razorpay/verify.
router.post('/razorpay/order', protect, c.createRazorpayOrder);
router.post('/razorpay/verify', protect, c.verifyRazorpayPayment);
router.post('/razorpay/dev-complete', protect, c.devRazorpayComplete); // 404 in prod

// Unified provider info — used by the frontend checkout to pick UI
router.get('/providers', optionalAuth, c.providers);

router.get('/transactions', protect, c.myTransactions);

// Connect onboarding + payouts (Phase 7)
router.post('/connect/onboarding-link', protect, payouts.connectOnboardingLink);
router.get('/connect/status', protect, payouts.connectStatus);
router.post('/connect/dev-complete', protect, payouts.devConnectComplete); // 404 in prod
router.get('/payouts/me', protect, payouts.myPayouts);
router.get('/payouts/unpaid', protect, payouts.myUnpaidEarnings);
router.post('/payouts/run', protect, requireRole('admin'), payouts.runWeeklyPayouts);

// Invoices (Phase 7)
router.get('/invoices/purchase/:id', protect, invoices.purchaseReceipt);
router.get('/invoices/payout/:id', protect, invoices.payoutStatement);

// Webhooks — mounted with raw body in server.js
router.post('/webhook', c.webhook);
router.post('/razorpay/webhook', c.razorpayWebhook);

module.exports = router;
