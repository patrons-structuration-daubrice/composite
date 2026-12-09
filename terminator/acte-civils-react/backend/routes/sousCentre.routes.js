const express = require('express');
const router = express.Router();
const { requireAuth, requireRole } = require('../middleware/auth');
const ctrl = require('../controllers/sousCentre.controller');

// Recherche publique (pas d'authentification) pour l'écran de connexion
router.get('/search', ctrl.publicSearch);

router.use(requireAuth, requireRole('administrateur'));
router.get('/', ctrl.list);
router.get('/:id', ctrl.getOne);
router.get('/:id/officiers', ctrl.listOfficiers);
router.get('/:id/secretaires', ctrl.listSecretaires);
router.post('/', ctrl.create);
router.put('/:id', ctrl.update);
router.delete('/:id', ctrl.remove);

module.exports = router;
