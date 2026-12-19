const express = require('express');
const { rateLimit } = require('express-rate-limit');
const router = express.Router();
const auth = require('../middleware/auth');
const aiController = require('../controllers/aiController');

const aiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many AI requests. Please wait a few minutes and try again.' },
});

router.post('/recommend', aiRateLimiter, aiController.recommend);
router.get('/admin/usage', auth, auth.requireRole('owner', 'admin'), aiController.getAdminUsage);
router.delete('/admin/logs', auth, auth.requireRole('owner'), aiController.clearAdminLogs);

module.exports = router;
