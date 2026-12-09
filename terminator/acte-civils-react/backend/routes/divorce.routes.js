const express = require('express');
const router = express.Router();
const { requireAuth, requireRole } = require('../middleware/auth');
const { archiveSouche, preventDuplicatePrint } = require('../middleware/souche');
const { requireValidatedForPrint } = require('../utils/workflow');
const ctrl = require('../controllers/divorce.controller');
const pdfCtrl = require('../controllers/pdf.controller');

router.use(requireAuth);
router.get('/', ctrl.list);
router.get('/:id', ctrl.getOne);
router.post('/', ctrl.create);
router.put('/:id', ctrl.update);
router.delete('/:id', ctrl.remove);
router.put('/:id/approve', requireRole('officier'), ctrl.approve);
router.put('/:id/reject', requireRole('officier'), ctrl.reject);
router.get('/:id/acte', requireValidatedForPrint('divorce'), pdfCtrl.acteDivorce);
router.get('/:id/acte/souche', requireValidatedForPrint('divorce'), preventDuplicatePrint('divorce'), archiveSouche('divorce'), pdfCtrl.acteDivorce);

module.exports = router;
