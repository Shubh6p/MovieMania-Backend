const { readNotifications, deleteNotificationsByTimestamps } = require('../utils/logger');

exports.list = async (req, res) => {
  try {
    const logs = await readNotifications();
    res.json(logs);
  } catch (err) {
    console.error('❌ Notification list error:', err);
    res.status(500).json({ error: 'Failed to load notifications' });
  }
};

exports.delete = async (req, res) => {
  try {
    const { indexes } = req.body;
    await deleteNotificationsByTimestamps(indexes || []);
    res.send('✅ Selected notifications deleted.');
  } catch (err) {
    console.error('❌ Notification delete error:', err);
    res.status(500).send('❌ Failed to delete notifications.');
  }
};
