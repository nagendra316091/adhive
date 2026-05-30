const router = require('express').Router();
const c = require('../controllers/userController');
const { protect, optionalAuth } = require('../middleware/auth');
const { uploadAvatar } = require('../middleware/upload');

router.get('/creators', c.listCreators);
router.get('/me/analytics', protect, c.creatorAnalytics);
router.put('/me', protect, uploadAvatar.single('avatar'), c.updateMe);
router.post('/:id/follow', protect, c.follow);
router.get('/:id', optionalAuth, c.getPublicProfile);

module.exports = router;
