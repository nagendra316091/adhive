const router = require('express').Router();
const c = require('../controllers/packController');
const { protect, optionalAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const v = require('../validators/packValidators');

router.get('/', validate(v.listPacksSchema, 'query'), optionalAuth, c.listPacks);
router.get('/me/owned', protect, c.myOwned);
router.get('/:id', optionalAuth, c.getPack);

router.post('/', protect, validate(v.createPackSchema), c.createPack);
router.patch('/:id', protect, validate(v.updatePackSchema), c.updatePack);
router.delete('/:id', protect, c.deletePack);

// Download — gated behind purchase verification
router.post('/:id/download', protect, c.download);

// DEV-ONLY mock purchase — gated by NODE_ENV in the controller
router.post('/:id/dev-purchase', protect, c.devMockPurchase);

module.exports = router;
