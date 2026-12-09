const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const ctrl = require('../controllers/lookup.controller');

router.use(requireAuth);
router.get('/acte/:type/:id', ctrl.acte);

module.exports = router;
