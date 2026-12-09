const express = require('express');
const router = express.Router();
const { requireAuth, requireRole } = require('../middleware/auth');
const { archiveSouche, preventDuplicatePrint } = require('../middleware/souche');
const { requireValidatedForPrint } = require('../utils/workflow');
const upload = require('../middleware/upload');
const ctrl = require('../controllers/mariage.controller');
const pdfCtrl = require('../controllers/pdf.controller.mariage');

router.use(requireAuth);
router.get('/', ctrl.list);
router.get('/:id', ctrl.getOne);
router.post('/', upload.single('photo'), ctrl.create);
router.put('/:id', upload.single('photo'), ctrl.update);
router.delete('/:id', ctrl.remove);
router.put('/:id/approve', requireRole('officier'), ctrl.approve);
router.put('/:id/reject', requireRole('officier'), ctrl.reject);
router.get('/:id/acte', requireValidatedForPrint('mariage'), pdfCtrl.acteMariage);
router.get('/:id/acte/souche', requireValidatedForPrint('mariage'), preventDuplicatePrint('mariage'), archiveSouche('mariage'), pdfCtrl.acteMariage);

module.exports = router;
