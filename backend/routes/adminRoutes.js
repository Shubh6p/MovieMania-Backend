const express = require('express');
const { rateLimit } = require('express-rate-limit');
const router = express.Router();
const auth = require('../middleware/auth');
const admin = require('../controllers/adminController');

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many login attempts, please try again later.' },
});

router.get('/api/profile', auth, admin.profile);
router.post('/api/admins', auth, auth.requireRole('owner'), admin.addAdmin);
router.put('/api/admins/:username', auth, auth.requireRole('owner'), admin.updateAdmin);
router.delete('/api/admins/:username', auth, auth.requireRole('owner'), admin.deleteAdmin);
router.get('/api/admins', auth, auth.requireRole('owner'), admin.listAdmins);
router.post('/api/admin/login', loginLimiter, admin.login);

module.exports = router;
