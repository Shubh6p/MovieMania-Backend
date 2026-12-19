const mongoose = require('mongoose');

const aiUsageSchema = new mongoose.Schema({
  date: { type: String, required: true, unique: true }, // YYYY-MM-DD (UTC)
  used: { type: Number, default: 0 }, // Actual Gemini API calls attempted today
  gemini: { type: Number, default: 0 },
  cached: { type: Number, default: 0 },
  greeting: { type: Number, default: 0 },
  blocked: { type: Number, default: 0 },
  fallback: { type: Number, default: 0 },
  error: { type: Number, default: 0 },
});

module.exports = mongoose.model('AiUsage', aiUsageSchema);
