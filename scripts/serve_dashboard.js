/**
 * Lightweight static server for the interactive Sales Performance Dashboard.
 * Serves /dashboard/* at root "/" and exposes /data/* for the 10,000-row CSV dataset.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PORT = Number(process.env.PORT || 8080);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  let filePath;

  if (urlPath === '/' || urlPath === '/index.html') {
    filePath = path.join(ROOT, 'dashboard', 'index.html');
  } else if (urlPath.startsWith('/data/')) {
    filePath = path.join(ROOT, urlPath);
  } else {
    filePath = path.join(ROOT, 'dashboard', urlPath);
  }

  const normalized = path.normalize(filePath);
  if (!normalized.startsWith(ROOT)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.readFile(normalized, (err, content) => {
    if (err) {
      res.writeHead(404);
      return res.end('Not found');
    }
    const ext = path.extname(normalized).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(content);
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Sales Performance Dashboard running at http://127.0.0.1:${PORT}`);
});
