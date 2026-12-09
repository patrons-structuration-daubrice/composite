const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const ctrl = require('../controllers/souche.controller');

router.use(requireAuth);
router.get('/', ctrl.list);
router.get('/verifier/:type/:id', ctrl.verifier);

module.exports = router;
