const router = require('express').Router();
const c = require('../controllers/notificationController');
const { protect } = require('../middleware/auth');

router.get('/', protect, c.list);
router.get('/unread-count', protect, c.unreadCount);
router.patch('/:id/read', protect, c.markRead);
router.patch('/read-all', protect, c.markAllRead);

module.exports = router;
