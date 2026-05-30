const router = require('express').Router();
const c = require('../controllers/promptController');
const { protect, optionalAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const v = require('../validators/promptValidators');

// Public listing + detail (anonymous-friendly; uses optionalAuth so promptText
// can be revealed if the caller is the owner or has purchased it)
router.get('/', validate(v.listPromptsSchema, 'query'), optionalAuth, c.listPrompts);
router.get('/me/unlocked', protect, c.myUnlocked);
router.get('/:id', optionalAuth, c.getPrompt);

// Creator / admin actions
router.post('/', protect, validate(v.createPromptSchema), c.createPrompt);
router.patch('/:id', protect, validate(v.updatePromptSchema), c.updatePrompt);
router.delete('/:id', protect, c.deletePrompt);

// Unlock after a successful purchase (called from /checkout/success)
router.post('/:id/unlock', protect, c.unlock);

// DEV-ONLY: mock purchase without Stripe — gated by NODE_ENV in the controller
router.post('/:id/dev-purchase', protect, c.devMockPurchase);

module.exports = router;
