const router = require('express').Router();
const c = require('../controllers/messageController');
const { protect } = require('../middleware/auth');

router.post('/', protect, c.sendMessage);
router.get('/conversations', protect, c.myConversations);
router.get('/conversations/:id', protect, c.conversationMessages);

module.exports = router;
