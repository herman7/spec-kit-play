import { createReadStream, createWriteStream, unlink, mkdirSync } from 'node:fs';
import { join, extname, basename } from 'node:path';
import { randomUUID } from 'node:crypto';
import { homedir } from 'node:os';
import sharp from 'sharp';
import { respond } from '../server.js';
import { apiError, ALLOWED_MIMES, MAX_FILE_SIZE } from './helpers.js';

const APP_DIR = join(homedir(), '.photo-albums');
const PHOTOS_DIR = join(APP_DIR, 'photos');
const THUMBS_DIR = join(APP_DIR, 'thumbs');

// Ensure directories exist
mkdirSync(PHOTOS_DIR, { recursive: true });
mkdirSync(THUMBS_DIR, { recursive: true });

// ── Pure data functions ───────────────────────────────────────────────────────

export function getPhotos(db, albumId) {
  const album = db.prepare('SELECT id FROM albums WHERE id = ?').get(albumId);
  if (!album) return null;

  return db
    .prepare('SELECT * FROM photos WHERE album_id = ? ORDER BY added_at ASC')
    .all(albumId)
    .map(photoToResponse);
}

export function deletePhoto(db, photoId) {
  const photo = db.prepare('SELECT * FROM photos WHERE id = ?').get(photoId);
  if (!photo) return false;

  // Clear cover reference on parent album if needed
  db.prepare('UPDATE albums SET cover_photo_id = NULL WHERE cover_photo_id = ?').run(photoId);

  db.prepare('DELETE FROM photos WHERE id = ?').run(photoId);

  // Best-effort file cleanup
  tryUnlink(photo.file_path);
  tryUnlink(photo.thumb_path);

  return true;
}

export function movePhoto(db, photoId, targetAlbumId) {
  const photo = db.prepare('SELECT * FROM photos WHERE id = ?').get(photoId);
  if (!photo) return null;

  const targetAlbum = db.prepare('SELECT id FROM albums WHERE id = ?').get(targetAlbumId);
  if (!targetAlbum) return null;

  // If this was the source album cover, clear it
  db.prepare('UPDATE albums SET cover_photo_id = NULL WHERE id = ? AND cover_photo_id = ?').run(
    photo.album_id,
    photoId
  );

  db.prepare('UPDATE photos SET album_id = ? WHERE id = ?').run(targetAlbumId, photoId);
  return photoToResponse(db.prepare('SELECT * FROM photos WHERE id = ?').get(photoId));
}

// ── Multipart upload ──────────────────────────────────────────────────────────

async function parseMultipartFile(req) {
  return new Promise((resolve, reject) => {
    const contentType = req.headers['content-type'] ?? '';
    const boundaryMatch = contentType.match(/boundary=([^\s;]+)/);
    if (!boundaryMatch) {
      return reject(apiError('VALIDATION_ERROR', 'Request must be multipart/form-data.', 'Use a file upload form.'));
    }
    const boundary = '--' + boundaryMatch[1];

    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('error', reject);
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('binary');
      const files = [];

      const parts = raw.split(boundary).slice(1, -1);
      for (const part of parts) {
        const [headerSection, ...bodyParts] = part.split('\r\n\r\n');
        const body = bodyParts.join('\r\n\r\n').replace(/\r\n$/, '');

        const nameMatch = headerSection.match(/name="([^"]+)"/);
        const filenameMatch = headerSection.match(/filename="([^"]+)"/);
        const mimeMatch = headerSection.match(/Content-Type:\s*([^\r\n]+)/i);

        if (!filenameMatch) continue; // skip non-file fields

        files.push({
          fieldname: nameMatch ? nameMatch[1] : 'file',
          filename: filenameMatch[1],
          mimetype: mimeMatch ? mimeMatch[1].trim() : 'application/octet-stream',
          buffer: Buffer.from(body, 'binary'),
        });
      }
      resolve(files);
    });
  });
}

async function saveUploadedPhoto(db, albumId, file) {
  const { filename, mimetype, buffer } = file;

  if (!ALLOWED_MIMES.has(mimetype)) {
    throw apiError('UNSUPPORTED_TYPE', `File type "${mimetype}" is not supported.`, 'Upload JPEG, PNG, HEIC, or WebP images.', 422);
  }
  if (buffer.length > MAX_FILE_SIZE) {
    throw apiError('FILE_TOO_LARGE', `File "${filename}" exceeds the 50 MB limit.`, 'Reduce the file size and try again.', 422);
  }

  const uuid = randomUUID();
  const ext = extname(filename) || '.jpg';
  const photoFilename = `${uuid}${ext}`;
  const thumbFilename = `${uuid}.webp`;
  const photoPath = join(PHOTOS_DIR, photoFilename);
  const thumbPath = join(THUMBS_DIR, thumbFilename);

  // Write original
  await writeBuffer(photoPath, buffer);

  // Generate thumbnail
  try {
    await sharp(buffer).resize(320, 320, { fit: 'cover' }).webp({ quality: 80 }).toFile(thumbPath);
  } catch {
    tryUnlink(photoPath);
    throw apiError('THUMBNAIL_ERROR', `Thumbnail generation failed for "${filename}". The file may be corrupt.`, 'Try a different image.', 422);
  }

  // Get image dimensions
  let width = null;
  let height = null;
  try {
    const meta = await sharp(buffer).metadata();
    width = meta.width ?? null;
    height = meta.height ?? null;
  } catch {
    // non-fatal: dimensions optional
  }

  const { lastInsertRowid } = db
    .prepare(
      'INSERT INTO photos (album_id, file_path, thumb_path, filename, mime_type, file_size, width, height) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .run(albumId, photoPath, thumbPath, basename(filename), mimetype, buffer.length, width, height);

  // Set as cover if album has none
  db.prepare('UPDATE albums SET cover_photo_id = ? WHERE id = ? AND cover_photo_id IS NULL').run(
    lastInsertRowid,
    albumId
  );

  return photoToResponse(db.prepare('SELECT * FROM photos WHERE id = ?').get(lastInsertRowid));
}

// ── File serving ──────────────────────────────────────────────────────────────

function serveFile(res, filePath, contentType) {
  const stream = createReadStream(filePath);
  stream.on('error', () => {
    respond(res, 404, { error: apiError('PHOTO_NOT_FOUND', 'File not found.', 'Check the filename.', 404) });
  });
  res.setHeader('Content-Type', contentType);
  res.writeHead(200);
  stream.pipe(res);
}

// ── HTTP route registration ───────────────────────────────────────────────────

export function registerPhotoRoutes(router, db) {
  router.get('/api/albums/:id/photos', (req, res) => {
    const photos = getPhotos(db, Number(req.params.id));
    if (photos === null) {
      return respond(res, 404, { error: apiError('ALBUM_NOT_FOUND', `Album ${req.params.id} not found.`, 'Check the id.', 404) });
    }
    respond(res, 200, photos);
  });

  router.post('/api/albums/:id/photos', async (req, res) => {
    const albumId = Number(req.params.id);
    const album = db.prepare('SELECT id FROM albums WHERE id = ?').get(albumId);
    if (!album) {
      return respond(res, 404, { error: apiError('ALBUM_NOT_FOUND', `Album ${albumId} not found.`, 'Check the id.', 404) });
    }

    try {
      const files = await parseMultipartFile(req);
      const results = [];
      for (const file of files) {
        results.push(await saveUploadedPhoto(db, albumId, file));
      }
      respond(res, 201, results);
    } catch (e) {
      respond(res, e.status ?? 400, { error: e });
    }
  });

  router.delete('/api/photos/:id', (req, res) => {
    const ok = deletePhoto(db, Number(req.params.id));
    if (!ok) return respond(res, 404, { error: apiError('PHOTO_NOT_FOUND', `Photo ${req.params.id} not found.`, 'Check the id.', 404) });
    respond(res, 204, null);
  });

  router.patch('/api/photos/:id', async (req, res) => {
    const photoId = Number(req.params.id);
    const body = await readJsonBody(req);
    const targetAlbumId = Number(body.album_id);
    const photo = movePhoto(db, photoId, targetAlbumId);
    if (!photo) return respond(res, 404, { error: apiError('PHOTO_NOT_FOUND', `Photo or target album not found.`, 'Check both ids.', 404) });
    respond(res, 200, photo);
  });

  router.get('/serve/photos/:filename', (req, res) => {
    const filename = sanitizeFilename(req.params.filename);
    serveFile(res, join(PHOTOS_DIR, filename), 'image/jpeg');
  });

  router.get('/serve/thumbs/:filename', (req, res) => {
    const filename = sanitizeFilename(req.params.filename);
    serveFile(res, join(THUMBS_DIR, filename), 'image/webp');
  });
}

// ── Utilities ─────────────────────────────────────────────────────────────────

function photoToResponse(photo) {
  return {
    ...photo,
    thumb_url: `/serve/thumbs/${basename(photo.thumb_path)}`,
    photo_url: `/serve/photos/${basename(photo.file_path)}`,
  };
}

function tryUnlink(filePath) {
  unlink(filePath, () => {}); // ignore errors
}

function writeBuffer(path, buffer) {
  return new Promise((resolve, reject) => {
    const stream = createWriteStream(path);
    stream.on('finish', resolve);
    stream.on('error', reject);
    stream.end(buffer);
  });
}

function sanitizeFilename(name) {
  // Prevent path traversal by stripping directory components
  return basename(name);
}

function readJsonBody(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => resolve(raw ? JSON.parse(raw) : {}));
  });
}
