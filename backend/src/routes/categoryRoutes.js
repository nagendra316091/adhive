const router = require('express').Router();
const c = require('../controllers/categoryController');
const { protect, requireRole } = require('../middleware/auth');

router.get('/', c.list);
router.post('/', protect, requireRole('admin'), c.create);
router.delete('/:id', protect, requireRole('admin'), c.remove);

module.exports = router;
