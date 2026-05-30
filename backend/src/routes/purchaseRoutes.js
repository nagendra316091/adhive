const router = require('express').Router();
const c = require('../controllers/purchaseController');
const { protect } = require('../middleware/auth');

router.get('/me', protect, c.myPurchases);
router.get('/creator/sales', protect, c.creatorSales);

module.exports = router;
