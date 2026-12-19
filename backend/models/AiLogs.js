const mongoose = require('mongoose');

const aiLogSchema = new mongoose.Schema({
  prompt: { type: String, required: true },
  responseMessage: { type: String, default: '' },
  recommendationsCount: { type: Number, default: 0 },
  status: {
    type: String,
    enum: ['gemini', 'cached', 'greeting', 'blocked', 'fallback', 'error'],
    default: 'gemini',
  },
  offTopic: { type: Boolean, default: false },
  ip: { type: String, default: '' },
  createdAt: {
    type: Date,
    default: Date.now,
    expires: '1d', // Automatically deletes temporary chat logs after 1 day
  },
});

module.exports = mongoose.model('AiLog', aiLogSchema);
