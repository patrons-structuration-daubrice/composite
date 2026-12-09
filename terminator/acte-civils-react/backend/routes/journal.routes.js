const express = require('express');
const router = express.Router();
const { requireAuth, requireRole } = require('../middleware/auth');
const ctrl = require('../controllers/journal.controller');

router.use(requireAuth, requireRole('administrateur', 'officier'));
router.get('/', ctrl.list);

module.exports = router;
