import { respond } from '../server.js';
import { withTransaction } from '../db.js';
import { parseBody, validateDate, validateName, apiError } from './helpers.js';

const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

// ── Pure data functions (tested directly in unit tests) ──────────────────────

export function getAlbum(db, id) {
  return db.prepare('SELECT * FROM albums WHERE id = ?').get(id) ?? null;
}

export function getAlbums(db) {
  return db
    .prepare(
      `SELECT a.*,
              COUNT(p.id) AS photo_count,
              ph.thumb_path AS cover_thumb_path
       FROM albums a
       LEFT JOIN photos p ON p.album_id = a.id
       LEFT JOIN photos ph ON ph.id = a.cover_photo_id
       GROUP BY a.id
       ORDER BY a.display_order ASC`
    )
    .all()
    .map((row) => ({
      ...row,
      cover_url: row.cover_thumb_path ? `/serve/thumbs/${row.cover_thumb_path.split('/').pop()}` : null,
      cover_thumb_path: undefined,
    }));
}

export function createAlbum(db, { name, date }) {
  validateName(name);
  validateDate(date);

  const maxOrder = db.prepare('SELECT COALESCE(MAX(display_order), -1) AS m FROM albums').get().m;

  const { lastInsertRowid } = db
    .prepare('INSERT INTO albums (name, date, display_order) VALUES (?, ?, ?)')
    .run(name.trim(), date, maxOrder + 1);

  return db.prepare('SELECT * FROM albums WHERE id = ?').get(lastInsertRowid);
}

export function updateAlbum(db, id, { name, date }) {
  validateName(name);
  validateDate(date);

  const existing = db.prepare('SELECT * FROM albums WHERE id = ?').get(id);
  if (!existing) return null;

  db.prepare('UPDATE albums SET name = ?, date = ? WHERE id = ?').run(name.trim(), date, id);
  return db.prepare('SELECT * FROM albums WHERE id = ?').get(id);
}

export function deleteAlbum(db, id) {
  const info = db.prepare('DELETE FROM albums WHERE id = ?').run(id);
  return info.changes > 0;
}

export function reorderAlbums(db, items) {
  const allIds = db.prepare('SELECT id FROM albums').all().map((r) => r.id);
  const incomingIds = items.map((i) => i.id);

  if (allIds.length !== incomingIds.length || !allIds.every((id) => incomingIds.includes(id))) {
    throw apiError('PARTIAL_IDS', 'All album ids must be included in the reorder payload.', 'Include every album id.');
  }

  const update = db.prepare('UPDATE albums SET display_order = ? WHERE id = ?');
  withTransaction(db, () => {
    for (const { id, display_order } of items) {
      update.run(display_order, id);
    }
  });
}

// ── HTTP route registration ──────────────────────────────────────────────────

export function registerAlbumRoutes(router, db) {
  router.get('/api/albums', (_req, res) => {
    respond(res, 200, getAlbums(db));
  });

  router.get('/api/albums/:id', (_req, res) => {
    const album = getAlbum(db, Number(_req.params.id));
    if (!album) return respond(res, 404, { error: apiError('ALBUM_NOT_FOUND', `Album ${_req.params.id} not found.`, 'Check the id.') });
    respond(res, 200, album);
  });

  router.post('/api/albums', async (req, res) => {
    try {
      const body = await parseBody(req);
      const album = createAlbum(db, body);
      respond(res, 201, album);
    } catch (e) {
      respond(res, e.status ?? 400, { error: e });
    }
  });

  router.put('/api/albums/:id', async (req, res) => {
    try {
      const body = await parseBody(req);
      const album = updateAlbum(db, Number(req.params.id), body);
      if (!album) return respond(res, 404, { error: apiError('ALBUM_NOT_FOUND', `Album ${req.params.id} not found.`, 'Check the id.') });
      respond(res, 200, album);
    } catch (e) {
      respond(res, e.status ?? 400, { error: e });
    }
  });

  router.delete('/api/albums/:id', (_req, res) => {
    const ok = deleteAlbum(db, Number(_req.params.id));
    if (!ok) return respond(res, 404, { error: apiError('ALBUM_NOT_FOUND', `Album ${_req.params.id} not found.`, 'Check the id.') });
    respond(res, 204, null);
  });

  router.patch('/api/albums/order', async (req, res) => {
    try {
      const body = await parseBody(req);
      reorderAlbums(db, body);
      respond(res, 200, { updated: body.length });
    } catch (e) {
      respond(res, e.status ?? 400, { error: e });
    }
  });
}

// Private helpers re-exported so tests can reach them via albums.js
export { DATE_RE };
