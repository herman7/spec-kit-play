import { createServer } from 'node:http';
import { createReadStream, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { getDb } from './db.js';
import { createRouter } from './router.js';
import { registerAlbumRoutes } from './routes/albums.js';
import { registerPhotoRoutes } from './routes/photos.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const DIST_DIR = join(__dirname, '../dist');

const MIME_TYPES = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

/** JSON response helper — exported so route handlers can use it. */
export function respond(res, status, body) {
  const payload = JSON.stringify(body);
  res.setHeader('Content-Type', 'application/json');
  res.writeHead(status);
  res.end(payload);
}

function serveStatic(req, res) {
  let urlPath = new URL(req.url, 'http://localhost').pathname;
  if (urlPath === '/' || urlPath === '/index.html') urlPath = '/index.html';

  const filePath = join(DIST_DIR, urlPath);

  if (!existsSync(filePath)) {
    respond(res, 404, { error: { code: 'NOT_FOUND', message: 'File not found.', hint: 'Check the URL.' } });
    return;
  }

  const mime = MIME_TYPES[extname(filePath)] ?? 'application/octet-stream';
  res.setHeader('Content-Type', mime);
  res.writeHead(200);
  createReadStream(filePath).pipe(res);
}

/** Create and return the HTTP server (does not start listening). */
export function createApp(db) {
  const router = createRouter();
  registerAlbumRoutes(router, db);
  registerPhotoRoutes(router, db);

  return createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    if (router.dispatch(req, res)) return;

    if (IS_PROD) {
      serveStatic(req, res);
      return;
    }

    respond(res, 404, { error: { code: 'NOT_FOUND', message: 'Route not found.', hint: 'Check the URL.' } });
  });
}

// Only start listening when this file is the main entry point
const isMain = process.argv[1] === fileURLToPath(import.meta.url);
if (isMain) {
  const db = getDb();
  const server = createApp(db);
  server.listen(PORT, () => {
    // eslint-disable-next-line no-console
    console.log(`Photo Albums server running at http://localhost:${PORT}`);
  });
}
