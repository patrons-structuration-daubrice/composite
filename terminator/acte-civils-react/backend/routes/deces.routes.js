const express = require('express');
const router = express.Router();
const { requireAuth, requireRole } = require('../middleware/auth');
const { archiveSouche, preventDuplicatePrint } = require('../middleware/souche');
const { requireValidatedForPrint } = require('../utils/workflow');
const ctrl = require('../controllers/deces.controller');
const pdfCtrl = require('../controllers/pdf.controller.deces');

router.use(requireAuth);
router.get('/', ctrl.list);
router.get('/:id', ctrl.getOne);
router.post('/', ctrl.create);
router.put('/:id', ctrl.update);
router.delete('/:id', ctrl.remove);
router.put('/:id/approve', requireRole('officier'), ctrl.approve);
router.put('/:id/reject', requireRole('officier'), ctrl.reject);
router.get('/:id/acte', requireValidatedForPrint('deces'), pdfCtrl.acteDeces);
// Même PDF, mais archivé automatiquement dans la souche (dossier + table `souche`)
router.get('/:id/acte/souche', requireValidatedForPrint('deces'), preventDuplicatePrint('deces'), archiveSouche('deces'), pdfCtrl.acteDeces);

module.exports = router;
