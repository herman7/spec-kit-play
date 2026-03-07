import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import sharp from 'sharp';
import { getTestDb } from '../../server/db.js';
import { createApp } from '../../server/server.js';

let server;
let baseUrl;
let db;
let albumId;

beforeEach(
  () =>
    new Promise((resolve) => {
      db = getTestDb();
      const { lastInsertRowid } = db
        .prepare('INSERT INTO albums (name, date, display_order) VALUES (?, ?, ?)')
        .run('Test', '2026-01', 0);
      albumId = lastInsertRowid;
      server = createApp(db);
      server.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://localhost:${port}`;
        resolve();
      });
    })
);

afterEach(() => new Promise((resolve) => server.close(resolve)));

function seedPhoto(suffix = 'a') {
  const { lastInsertRowid } = db
    .prepare(
      'INSERT INTO photos (album_id, file_path, thumb_path, filename, mime_type, file_size) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(albumId, `/p/${suffix}.jpg`, `/t/${suffix}.webp`, `${suffix}.jpg`, 'image/jpeg', 1024);
  return lastInsertRowid;
}

async function jsonReq(method, path, body) {
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  if (body !== undefined) opts.body = JSON.stringify(body);
  const res = await fetch(`${baseUrl}${path}`, opts);
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

/** Build a minimal multipart/form-data body with a single file part. */
function buildMultipart(boundary, filename, mimeType, fileBuffer) {
  return Buffer.concat([
    Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${mimeType}\r\n\r\n`
    ),
    fileBuffer,
    Buffer.from(`\r\n--${boundary}--`),
  ]);
}

describe('GET /api/albums/:id/photos', () => {
  it('returns 200 with empty array for album with no photos', async () => {
    const { status, body } = await jsonReq('GET', `/api/albums/${albumId}/photos`);
    expect(status).toBe(200);
    expect(body).toEqual([]);
  });

  it('returns 404 for unknown album', async () => {
    const { status, body } = await jsonReq('GET', '/api/albums/999/photos');
    expect(status).toBe(404);
    expect(body.error.code).toBe('ALBUM_NOT_FOUND');
  });

  it('returns photos for an album', async () => {
    seedPhoto();
    const { status, body } = await jsonReq('GET', `/api/albums/${albumId}/photos`);
    expect(status).toBe(200);
    expect(body).toHaveLength(1);
    expect(body[0].thumb_url).toBeDefined();
    expect(body[0].photo_url).toBeDefined();
  });
});

describe('DELETE /api/photos/:id', () => {
  it('returns 204 on success', async () => {
    const photoId = seedPhoto();
    const { status } = await jsonReq('DELETE', `/api/photos/${photoId}`);
    expect(status).toBe(204);
  });

  it('returns 404 when photo not found', async () => {
    const { status, body } = await jsonReq('DELETE', '/api/photos/999');
    expect(status).toBe(404);
    expect(body.error.code).toBe('PHOTO_NOT_FOUND');
  });
});

describe('PATCH /api/photos/:id (move)', () => {
  it('moves photo to target album and returns 200', async () => {
    const { lastInsertRowid: dstId } = db
      .prepare('INSERT INTO albums (name, date, display_order) VALUES (?, ?, ?)')
      .run('Dst', '2026-02', 1);
    const photoId = seedPhoto();
    const { status, body } = await jsonReq('PATCH', `/api/photos/${photoId}`, { album_id: dstId });
    expect(status).toBe(200);
    expect(body.album_id).toBe(dstId);
  });

  it('returns 404 when photo not found', async () => {
    const { status } = await jsonReq('PATCH', '/api/photos/999', { album_id: albumId });
    expect(status).toBe(404);
  });
});

describe('POST /api/albums/:id/photos (upload)', () => {
  it('returns 404 when album not found', async () => {
    const res = await fetch(`${baseUrl}/api/albums/999/photos`, {
      method: 'POST',
      headers: { 'Content-Type': 'multipart/form-data; boundary=abc' },
      body: '--abc--',
    });
    expect(res.status).toBe(404);
  });

  it('returns 400 when content-type has no boundary (not multipart)', async () => {
    const res = await fetch(`${baseUrl}/api/albums/${albumId}/photos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 422 when file MIME type is not allowed', async () => {
    const boundary = 'testbnd';
    const body = buildMultipart(boundary, 'file.txt', 'text/plain', Buffer.from('hello'));
    const res = await fetch(`${baseUrl}/api/albums/${albumId}/photos`, {
      method: 'POST',
      headers: { 'Content-Type': `multipart/form-data; boundary=${boundary}` },
      body,
    });
    expect(res.status).toBe(422);
    const json = await res.json();
    expect(json.error.code).toBe('UNSUPPORTED_TYPE');
  });

  it('uploads a valid JPEG and returns 201 with photo data', async () => {
    // Generate 1×1 white JPEG
    const imgBuffer = await sharp({
      create: { width: 1, height: 1, channels: 3, background: { r: 255, g: 255, b: 255 } },
    })
      .jpeg()
      .toBuffer();

    const boundary = 'imgboundary';
    const body = buildMultipart(boundary, 'test.jpg', 'image/jpeg', imgBuffer);

    const res = await fetch(`${baseUrl}/api/albums/${albumId}/photos`, {
      method: 'POST',
      headers: { 'Content-Type': `multipart/form-data; boundary=${boundary}` },
      body,
    });

    expect(res.status).toBe(201);
    const photos = await res.json();
    expect(photos).toHaveLength(1);
    expect(photos[0].filename).toBe('test.jpg');
    expect(photos[0].thumb_url).toBeDefined();
    expect(photos[0].photo_url).toBeDefined();

    // Serve the thumbnail (covers serveFile + sanitizeFilename success path)
    const thumbRes = await fetch(`${baseUrl}${photos[0].thumb_url}`);
    expect(thumbRes.status).toBe(200);

    // Serve the original photo
    const photoRes = await fetch(`${baseUrl}${photos[0].photo_url}`);
    expect(photoRes.status).toBe(200);

    // Clean up: delete the uploaded photo (also exercises tryUnlink with real paths)
    const delRes = await jsonReq('DELETE', `/api/photos/${photos[0].id}`);
    expect(delRes.status).toBe(204);
  });
});
