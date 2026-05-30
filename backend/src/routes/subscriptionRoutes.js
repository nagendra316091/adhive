const router = require('express').Router();
const c = require('../controllers/subscriptionController');
const { protect } = require('../middleware/auth');

router.get('/plans', c.listPlans);
router.get('/me', protect, c.mySubscription);

module.exports = router;
