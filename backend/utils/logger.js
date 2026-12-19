const fs = require('fs');
const path = require('path');
const Notification = require('../models/Notifications');

const logFile = path.resolve(__dirname, '..', 'notifications.log');

function logNotification(message) {
  const now = new Date();
  const ts = now.getTime();
  Notification.create({ message, timestamp: ts, createdAt: now }).catch((err) =>
    console.error('⚠️ Failed to save notification to DB:', err.message)
  );
  try {
    fs.appendFileSync(logFile, `[${now.toISOString()}] ${message}\n`);
  } catch {
    // ignore local file errors on read-only filesystems
  }
}

async function readNotifications() {
  try {
    const docs = await Notification.find().sort({ timestamp: 1 }).limit(200).lean();
    if (docs.length > 0) {
      return docs.map((d) => ({
        _id: String(d._id),
        timestamp: d.timestamp || new Date(d.createdAt).getTime(),
        message: d.message,
      }));
    }
  } catch (err) {
    console.error('⚠️ Failed to read notifications from DB:', err.message);
  }

  if (!fs.existsSync(logFile)) return [];
  return fs
    .readFileSync(logFile, 'utf-8')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const match = line.match(/\[(.*?)\]\s(.+)/);
      if (!match) return null;
      const ts = new Date(match[1]).getTime();
      return Number.isNaN(ts) ? null : { timestamp: ts, message: match[2] };
    })
    .filter(Boolean);
}

async function deleteNotificationsByTimestamps(indexes = []) {
  if (!Array.isArray(indexes) || indexes.length === 0) return;

  try {
    await Notification.deleteMany({ timestamp: { $in: indexes } });
  } catch (err) {
    console.error('⚠️ Failed to delete notifications from DB:', err.message);
  }

  if (!fs.existsSync(logFile)) return;
  const lines = fs
    .readFileSync(logFile, 'utf-8')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const filtered = lines.filter((line) => {
    const match = line.match(/\[(.*?)\]/);
    if (!match) return false;
    const ts = new Date(match[1]).getTime();
    return Number.isNaN(ts) ? false : !indexes.includes(ts);
  });

  if (filtered.length === 0) {
    if (fs.existsSync(logFile)) fs.unlinkSync(logFile);
  } else {
    fs.writeFileSync(logFile, filtered.join('\n') + '\n');
  }
}

module.exports = { logNotification, readNotifications, deleteNotificationsByTimestamps };
