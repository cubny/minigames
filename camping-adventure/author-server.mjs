#!/usr/bin/env node
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WORKSPACE_ROOT = path.resolve(__dirname, '..');
const ASSETS_DIR = path.join(__dirname, 'assets');
const DATA_DIR = path.join(__dirname, 'data');
const CAMPAIGN_PATH = path.join(DATA_DIR, 'campaign.json');

const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT) || 4173;
const MAX_BODY_BYTES = 20 * 1024 * 1024;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error('Request body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function sanitizeSlug(name, fallback = 'sprite') {
  const cleaned = String(name || fallback)
    .toLowerCase()
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || fallback;
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || '/', `http://${HOST}:${PORT}`);
  const pathname = decodeURIComponent(urlObj.pathname);

  // -------------------------------------------------------------------------
  // Local Author API Endpoints
  // -------------------------------------------------------------------------
  if (req.method === 'GET' && pathname === '/api/author-status') {
    return sendJson(res, 200, { ok: true, authorMode: true });
  }

  if (req.method === 'POST' && pathname === '/api/save-asset') {
    try {
      const { filename, dataUrl } = await readJsonBody(req);
      if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
        return sendJson(res, 400, { ok: false, error: 'Expected image dataUrl' });
      }
      const match = /^data:image\/([a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUrl);
      if (!match) {
        return sendJson(res, 400, { ok: false, error: 'Unsupported data URL format' });
      }
      const subtype = match[1].toLowerCase();
      const ext = subtype === 'jpeg' ? 'jpg' : subtype === 'svg+xml' ? 'svg' : subtype.replace(/[^a-z0-9]/g, '') || 'png';
      const safeName = `${sanitizeSlug(filename, 'custom-sprite')}.${ext}`;
      const buf = Buffer.from(match[2], 'base64');

      fs.mkdirSync(ASSETS_DIR, { recursive: true });
      fs.writeFileSync(path.join(ASSETS_DIR, safeName), buf);
      console.log(`[author] Saved asset: camping-adventure/assets/${safeName} (${Math.round(buf.length / 1024)} KB)`);
      return sendJson(res, 200, {
        ok: true,
        path: `./assets/${safeName}`,
        bytes: buf.length,
      });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  if (req.method === 'POST' && pathname === '/api/save-campaign') {
    try {
      const body = await readJsonBody(req);
      if (!body || !Array.isArray(body.levels) || body.levels.length === 0) {
        return sendJson(res, 400, { ok: false, error: 'Campaign must include at least one level' });
      }
      const payload = {
        version: Number(body.version) || 1,
        builtinOverrides: body.builtinOverrides && typeof body.builtinOverrides === 'object' ? body.builtinOverrides : {},
        customTypes: Array.isArray(body.customTypes) ? body.customTypes : [],
        levels: body.levels,
      };
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(CAMPAIGN_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
      console.log(`[author] Saved campaign.json (${payload.levels.length} levels, ${payload.customTypes.length} custom types, ${Object.keys(payload.builtinOverrides).length} default overrides)`);
      return sendJson(res, 200, {
        ok: true,
        levelCount: payload.levels.length,
      });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // -------------------------------------------------------------------------
  // Static File Server (Workspace Root)
  // -------------------------------------------------------------------------
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405);
    res.end('Method Not Allowed');
    return;
  }

  let relPath = pathname === '/' ? '/camping-adventure/index.html' : pathname;
  if (relPath.endsWith('/')) relPath += 'index.html';

  const fullPath = path.resolve(WORKSPACE_ROOT, '.' + relPath);
  if (!fullPath.startsWith(WORKSPACE_ROOT)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(fullPath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(fullPath).pipe(res);
  });
});

server.listen(PORT, HOST, () => {
  console.log('');
  console.log('  Camping Adventure — Author Server running!');
  console.log(`  Open: http://${HOST}:${PORT}/camping-adventure/`);
  console.log('  Saves directly to camping-adventure/data/campaign.json & camping-adventure/assets/');
  console.log('');
});
