const Admin = require('../models/Admins');
const Session = require('../models/Sessions');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { logNotification } = require('../utils/logger');

const JWT_SECRET = process.env.JWT_SECRET || 'yourSuperSecretKey';
const BCRYPT_PREFIX_RE = /^\$2[aby]\$/;

exports.profile = async (req, res) => {
  try {
    const admin = await Admin.findOne({ username: req.user.username }).select('-password');
    if (!admin) return res.status(404).json({ error: 'User not found' });
    res.json(admin);
  } catch (e) {
    console.error('❌ Profile error:', e);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.addAdmin = async (req, res) => {
  try {
    const { username, password, role } = req.body;
    if (!username || !password) {
      return res.status(400).json({ success: false, error: 'Username and password are required' });
    }
    const exists = await Admin.findOne({ username });
    if (exists) return res.json({ success: false, error: 'Username exists' });

    const hashedPassword = await bcrypt.hash(password, 10);
    await new Admin({
      username,
      password: hashedPassword,
      role: role || 'admin',
      createdAt: new Date(),
    }).save();
    logNotification(`Admin added: ${username}`);
    res.json({ success: true });
  } catch (e) {
    console.error('❌ Add admin error:', e);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
};

exports.updateAdmin = async (req, res) => {
  try {
    const { password, role, newUsername } = req.body;
    const updates = {};
    if (newUsername) updates.username = newUsername;
    if (password) updates.password = await bcrypt.hash(password, 10);
    if (role) updates.role = role;

    const admin = await Admin.findOneAndUpdate(
      { username: req.params.username },
      { $set: updates },
      { new: true }
    ).select('-password');

    if (!admin) return res.json({ success: false, error: 'Not found' });
    res.json({ success: true });
  } catch (e) {
    console.error('❌ Update admin error:', e);
    if (e.code === 11000) {
      return res.json({ success: false, error: 'Username already exists' });
    }
    res.json({ success: false, error: 'Internal server error' });
  }
};

exports.deleteAdmin = async (req, res) => {
  try {
    await Admin.deleteOne({ username: req.params.username });
    logNotification(`Admin deleted: ${req.params.username}`);
    res.json({ success: true });
  } catch (e) {
    console.error('❌ Delete admin error:', e);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
};

exports.listAdmins = async (req, res) => {
  try {
    const admins = await Admin.find().select('-password');
    res.json(admins);
  } catch (e) {
    console.error('❌ List admins error:', e);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.login = async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const admin = await Admin.findOne({ username });
    if (!admin) return res.status(401).json({ success: false, message: 'Invalid credentials' });

    let isMatch = false;
    if (BCRYPT_PREFIX_RE.test(admin.password)) {
      isMatch = await bcrypt.compare(password, admin.password);
    } else {
      // Legacy plaintext password check + automatic migration to bcrypt hash
      isMatch = password === admin.password;
      if (isMatch) {
        const hashed = await bcrypt.hash(password, 10);
        await Admin.updateOne({ _id: admin._id }, { $set: { password: hashed } });
      }
    }

    if (!isMatch) return res.status(401).json({ success: false, message: 'Invalid credentials' });

    const token = jwt.sign(
      { username: admin.username, role: admin.role },
      JWT_SECRET,
      { expiresIn: '2h' }
    );
    await new Session({ token }).save();

    res.json({
      success: true,
      token,
      user: { username: admin.username, role: admin.role },
    });
  } catch (e) {
    console.error('❌ Internal login error:', e);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
};
