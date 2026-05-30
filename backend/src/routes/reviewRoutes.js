const router = require('express').Router();
const c = require('../controllers/reviewController');
const { protect } = require('../middleware/auth');

router.get('/ad/:adId', c.listForAd);
router.post('/', protect, c.createReview);
router.delete('/:id', protect, c.deleteReview);

module.exports = router;
