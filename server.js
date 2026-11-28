const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const profilesHandler = require('./api/profiles');

const PUBLIC_DIR = path.resolve(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

function createExpressLikeRes(nodeRes) {
  return {
    statusCode: 200,
    headers: {},
    setHeader(k, v) {
      nodeRes.setHeader(k, v);
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      const body = JSON.stringify(payload);
      nodeRes.writeHead(this.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
      nodeRes.end(body);
    },
  };
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1e6) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function createAppServer() {
  return http.createServer(async (req, res) => {
    const parsed = new URL(req.url || '/', 'http://localhost');

    if (parsed.pathname === '/api/profiles') {
      try {
        req.query = Object.fromEntries(parsed.searchParams.entries());
        req.body = req.method === 'POST' || req.method === 'PUT' ? await readJsonBody(req) : {};
        await profilesHandler(req, createExpressLikeRes(res));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: err.message }));
      }
      return;
    }

    let relPath = parsed.pathname === '/' ? 'index.html' : parsed.pathname.replace(/^\/+/, '');
    if (relPath.includes('..')) {
      res.writeHead(403, { 'Content-Type': 'text/plain' });
      res.end('Forbidden');
      return;
    }

    const target = path.resolve(PUBLIC_DIR, relPath);
    if (!target.startsWith(PUBLIC_DIR) || !fs.existsSync(target) || fs.statSync(target).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
      return;
    }

    const ext = path.extname(target).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(target).pipe(res);
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  const server = createAppServer();
  server.listen(port, () => {
    console.log(`Personal Information System running at http://localhost:${port}`);
  });
}

module.exports = { createAppServer };
