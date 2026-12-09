const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const ctrl = require('../controllers/dashboard.controller');

router.use(requireAuth);
router.get('/stats', ctrl.stats);

module.exports = router;
