const router = require('express').Router();
const c = require('../controllers/searchController');

router.get('/', c.globalSearch);

module.exports = router;
