const router = require('express').Router();
const c = require('../controllers/adController');
const { protect, optionalAuth } = require('../middleware/auth');
const { uploadAdAssets } = require('../middleware/upload');
const validate = require('../middleware/validate');
const v = require('../validators/adValidators');

router.get('/', validate(v.listAdsSchema, 'query'), optionalAuth, c.listAds);
router.get('/trending', c.trending);
router.get('/featured', c.featured);
router.get('/saved/me', protect, c.mySavedAds);
router.get('/:id', optionalAuth, c.getAd);
router.get('/:id/download', protect, c.download);
router.post('/:id/save', protect, c.toggleSave);

router.post(
  '/',
  protect,
  uploadAdAssets.fields([
    { name: 'previews', maxCount: 8 },
    { name: 'assets', maxCount: 12 },
  ]),
  validate(v.createAdSchema),
  c.createAd
);

router.put('/:id', protect, validate(v.updateAdSchema), c.updateAd);
router.delete('/:id', protect, c.deleteAd);

module.exports = router;
