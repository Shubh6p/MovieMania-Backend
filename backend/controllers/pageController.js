const path = require('path');
const fs = require('fs');

const frontendDir = path.join(__dirname, '..', '..', 'MovieMania-Frontend-main');
const distIndex = path.join(frontendDir, 'dist', 'index.html');

exports.serveStatic = (req, res, next) => {
  const pagePath = path.join(frontendDir, `${req.params.page}.html`);
  if (fs.existsSync(pagePath)) res.sendFile(pagePath);
  else next();
};

exports.home = (req, res) => {
  if (fs.existsSync(distIndex)) {
    return res.sendFile(distIndex);
  }
  res.json({ ok: true, message: 'MovieMania Backend API is running.' });
};
