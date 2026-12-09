const express = require('express');
const router = express.Router();
const upload = require('../middleware/upload');
const { requireAuth } = require('../middleware/auth');
const ctrl = require('../controllers/auth.controller');

router.post('/register', upload.single('photo'), ctrl.register);
router.post('/login', ctrl.login);
router.post('/logout', ctrl.logout);
router.get('/me', requireAuth, ctrl.me);
router.put('/profile', requireAuth, upload.single('photo'), ctrl.updateProfile);
router.put('/centre', requireAuth, ctrl.updateCentre);

module.exports = router;
