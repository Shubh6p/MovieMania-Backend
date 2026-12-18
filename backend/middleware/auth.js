const jwt = require('jsonwebtoken');
const Admin = require('../models/Admins');

const JWT_SECRET = process.env.JWT_SECRET || 'yourSuperSecretKey';

function authenticateToken(req, res, next) {
  const token =
    (req.headers['authorization'] && req.headers['authorization'].split(' ')[1]) ||
    req.query.token;
  if (!token) return res.sendStatus(401);

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.sendStatus(403);
    req.user = user;
    next();
  });
}

function requireRole(...allowedRoles) {
  return async (req, res, next) => {
    try {
      if (!req.user || !req.user.username) {
        return res.sendStatus(401);
      }
      let role = req.user.role;
      if (!role) {
        const admin = await Admin.findOne({ username: req.user.username }).select('role');
        role = admin?.role;
      }
      if (!role || !allowedRoles.includes(role)) {
        return res.status(403).json({ success: false, error: 'Forbidden: insufficient permissions' });
      }
      req.user.role = role;
      next();
    } catch (err) {
      console.error('❌ Role verification error:', err);
      res.status(500).json({ success: false, error: 'Internal server error' });
    }
  };
}

authenticateToken.requireRole = requireRole;

module.exports = authenticateToken;
