const express = require('express');
const router = express.Router();
const { requireAuth, requireRole } = require('../middleware/auth');
const upload = require('../middleware/upload');
const ctrl = require('../controllers/secretaire.controller');

router.use(requireAuth);
router.get('/', requireRole('administrateur', 'officier'), ctrl.list);
router.get('/:id', requireRole('administrateur', 'officier'), ctrl.getOne);
router.post('/', requireRole('administrateur'), upload.single('photo'), ctrl.create);
router.put('/:id', requireRole('administrateur'), upload.single('photo'), ctrl.update);
router.delete('/:id', requireRole('administrateur'), ctrl.remove);

module.exports = router;
