import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { getTestDb } from '../../server/db.js';
import { createApp } from '../../server/server.js';

let server;
let baseUrl;
let db;

beforeEach(
  () =>
    new Promise((resolve) => {
      db = getTestDb();
      server = createApp(db);
      server.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://localhost:${port}`;
        resolve();
      });
    })
);

afterEach(() => new Promise((resolve) => server.close(resolve)));

async function req(method, path, body) {
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  if (body !== undefined) opts.body = JSON.stringify(body);
  const res = await fetch(`${baseUrl}${path}`, opts);
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

describe('GET /api/albums', () => {
  it('returns 200 with empty array when no albums', async () => {
    const { status, body } = await req('GET', '/api/albums');
    expect(status).toBe(200);
    expect(body).toEqual([]);
  });

  it('returns albums with photo_count and cover_url fields', async () => {
    await req('POST', '/api/albums', { name: 'Test', date: '2025-07' });
    const { body } = await req('GET', '/api/albums');
    expect(body[0].photo_count).toBe(0);
    expect(body[0].cover_url).toBeNull();
  });
});

describe('POST /api/albums', () => {
  it('returns 201 with created album', async () => {
    const { status, body } = await req('POST', '/api/albums', { name: 'Summer', date: '2025-07' });
    expect(status).toBe(201);
    expect(body.name).toBe('Summer');
    expect(body.id).toBeDefined();
  });

  it('returns 400 on missing name', async () => {
    const { status, body } = await req('POST', '/api/albums', { name: '', date: '2025-07' });
    expect(status).toBe(400);
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 400 on invalid date', async () => {
    const { status, body } = await req('POST', '/api/albums', { name: 'X', date: 'bad' });
    expect(status).toBe(400);
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('PUT /api/albums/:id', () => {
  it('returns 200 with updated album', async () => {
    const { body: created } = await req('POST', '/api/albums', { name: 'Old', date: '2025-01' });
    const { status, body } = await req('PUT', `/api/albums/${created.id}`, { name: 'New', date: '2025-06' });
    expect(status).toBe(200);
    expect(body.name).toBe('New');
  });

  it('returns 404 when album not found', async () => {
    const { status, body } = await req('PUT', '/api/albums/999', { name: 'X', date: '2025-01' });
    expect(status).toBe(404);
    expect(body.error.code).toBe('ALBUM_NOT_FOUND');
  });

  it('returns 400 on validation error', async () => {
    const { body: created } = await req('POST', '/api/albums', { name: 'A', date: '2025-01' });
    const { status } = await req('PUT', `/api/albums/${created.id}`, { name: '', date: '2025-01' });
    expect(status).toBe(400);
  });
});

describe('DELETE /api/albums/:id', () => {
  it('returns 204 on success', async () => {
    const { body: created } = await req('POST', '/api/albums', { name: 'Del', date: '2025-01' });
    const { status } = await req('DELETE', `/api/albums/${created.id}`);
    expect(status).toBe(204);
  });

  it('returns 404 when album not found', async () => {
    const { status, body } = await req('DELETE', '/api/albums/999');
    expect(status).toBe(404);
    expect(body.error.code).toBe('ALBUM_NOT_FOUND');
  });
});

describe('PATCH /api/albums/order', () => {
  it('returns 200 with count of updated albums', async () => {
    const { body: a } = await req('POST', '/api/albums', { name: 'A', date: '2025-01' });
    const { body: b } = await req('POST', '/api/albums', { name: 'B', date: '2025-02' });
    const { status, body } = await req('PATCH', '/api/albums/order', [
      { id: a.id, display_order: 1 },
      { id: b.id, display_order: 0 },
    ]);
    expect(status).toBe(200);
    expect(body.updated).toBe(2);
  });

  it('returns 400 when not all album ids included', async () => {
    const { body: a } = await req('POST', '/api/albums', { name: 'A', date: '2025-01' });
    await req('POST', '/api/albums', { name: 'B', date: '2025-02' });
    const { status } = await req('PATCH', '/api/albums/order', [{ id: a.id, display_order: 0 }]);
    expect(status).toBe(400);
  });
});

describe('unmatched routes and CORS', () => {
  it('returns 404 for an unknown route', async () => {
    const { status } = await req('GET', '/api/unknown');
    expect(status).toBe(404);
  });

  it('returns 204 for OPTIONS preflight', async () => {
    const res = await fetch(`${baseUrl}/api/albums`, { method: 'OPTIONS' });
    expect(res.status).toBe(204);
  });
});
