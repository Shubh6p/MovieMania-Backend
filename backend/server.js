const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const fs = require('fs');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const bodyParser = require('body-parser');
const mongoose = require('mongoose');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('trust proxy', 1);

// Security headers & CORS
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean)
  : null;

app.use(
  cors(
    allowedOrigins && allowedOrigins.length > 0
      ? { origin: allowedOrigins, credentials: true }
      : undefined
  )
);

app.use(bodyParser.json({ limit: '2mb' }));

// General API rate limiting
app.use(
  '/api/',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
  })
);

app.use('/images', express.static(path.join(__dirname, '..', 'images')));
app.use('/admin', express.static(path.join(__dirname, '..', 'admin')));

// MongoDB connection
if (!process.env.MONGO_URI) {
  console.error('❌ MONGO_URI is not defined in .env');
} else {
  mongoose
    .connect(process.env.MONGO_URI)
    .then(() => console.log('✅ Connected to MongoDB'))
    .catch((err) => console.error('❌ MongoDB connection error:', err));
}

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    ok: true,
    status: 'healthy',
    dbState: mongoose.connection.readyState,
    uptime: Math.floor(process.uptime()),
  });
});

// Serve built React frontend if dist exists
const frontendDistDir = path.join(__dirname, '..', '..', 'MovieMania-Frontend-main', 'dist');
const hasReactBuild = fs.existsSync(path.join(frontendDistDir, 'index.html'));
if (hasReactBuild) {
  app.use(express.static(frontendDistDir));
}

// Routes
app.use(require('./routes/movieRoutes'));
app.use(require('./routes/seriesRoutes'));
app.use(require('./routes/adminRoutes'));
app.use(require('./routes/sessionRoutes'));
app.use(require('./routes/notificationRoutes'));
app.use(require('./routes/statsRoutes'));
app.use(require('./routes/uploadRoutes'));
app.use(require('./routes/backupRoutes'));
app.use('/api/ai', require('./routes/aiRoutes'));
app.use(require('./routes/pageRoutes'));

// Fallback 404 handler for unmatched routes
app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'Endpoint not found' });
  }
  if (hasReactBuild) {
    return res.sendFile(path.join(frontendDistDir, 'index.html'));
  }
  res.status(404).json({ error: 'Route not found' });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('❌ Unhandled server error:', err);
  if (res.headersSent) return next(err);
  res.status(500).json({ error: 'Internal server error' });
});

const server = app.listen(PORT, () => {
  console.log(`✅ MovieMania server running at http://localhost:${PORT}`);
});

function shutdown(signal) {
  console.log(`\n${signal} received. Closing server gracefully...`);
  server.close(async () => {
    try {
      await mongoose.connection.close();
      console.log('✅ MongoDB connection closed.');
      process.exit(0);
    } catch (err) {
      console.error('❌ Error closing MongoDB connection:', err);
      process.exit(1);
    }
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
