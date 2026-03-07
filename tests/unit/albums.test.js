import { describe, it, expect, beforeEach } from 'vitest';
import { getTestDb } from '../../server/db.js';
import {
  getAlbums,
  createAlbum,
  updateAlbum,
  deleteAlbum,
  reorderAlbums,
} from '../../server/routes/albums.js';

describe('albums route handlers', () => {
  let db;

  beforeEach(() => {
    db = getTestDb();
  });

  // ── GET /api/albums ──────────────────────────────────────────────────────
  describe('getAlbums', () => {
    it('returns empty array when no albums exist', () => {
      const result = getAlbums(db);
      expect(result).toEqual([]);
    });

    it('returns albums sorted by display_order ascending', () => {
      db.prepare('INSERT INTO albums (name, date, display_order) VALUES (?, ?, ?)').run('B', '2026-01', 1);
      db.prepare('INSERT INTO albums (name, date, display_order) VALUES (?, ?, ?)').run('A', '2026-01', 0);
      const albums = getAlbums(db);
      expect(albums[0].name).toBe('A');
      expect(albums[1].name).toBe('B');
    });

    it('includes photo_count for each album', () => {
      const { lastInsertRowid: albumId } = db
        .prepare('INSERT INTO albums (name, date, display_order) VALUES (?, ?, ?)')
        .run('X', '2026-02', 0);
      db.prepare(
        'INSERT INTO photos (album_id, file_path, thumb_path, filename, mime_type, file_size) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(albumId, '/p/a.jpg', '/t/a.webp', 'a.jpg', 'image/jpeg', 100);

      const albums = getAlbums(db);
      expect(albums[0].photo_count).toBe(1);
    });
  });

  // ── POST /api/albums ─────────────────────────────────────────────────────
  describe('createAlbum', () => {
    it('creates album and returns it with display_order set', () => {
      const album = createAlbum(db, { name: 'Summer', date: '2025-07' });
      expect(album.id).toBeDefined();
      expect(album.name).toBe('Summer');
      expect(album.date).toBe('2025-07');
      expect(typeof album.display_order).toBe('number');
    });

    it('throws on missing name', () => {
      expect(() => createAlbum(db, { name: '', date: '2025-07' })).toThrow();
    });

    it('throws on invalid date format', () => {
      expect(() => createAlbum(db, { name: 'X', date: '2025-13' })).toThrow();
    });

    it('sets display_order to MAX + 1', () => {
      createAlbum(db, { name: 'A', date: '2025-01' });
      const second = createAlbum(db, { name: 'B', date: '2025-02' });
      expect(second.display_order).toBe(1);
    });
  });

  // ── PUT /api/albums/:id ──────────────────────────────────────────────────
  describe('updateAlbum', () => {
    it('updates name and date', () => {
      const { id } = createAlbum(db, { name: 'Old', date: '2025-01' });
      const updated = updateAlbum(db, id, { name: 'New', date: '2025-06' });
      expect(updated.name).toBe('New');
      expect(updated.date).toBe('2025-06');
    });

    it('returns null when album not found', () => {
      const result = updateAlbum(db, 999, { name: 'X', date: '2025-01' });
      expect(result).toBeNull();
    });
  });

  // ── DELETE /api/albums/:id ───────────────────────────────────────────────
  describe('deleteAlbum', () => {
    it('returns true and removes album', () => {
      const { id } = createAlbum(db, { name: 'Del', date: '2025-01' });
      const ok = deleteAlbum(db, id);
      expect(ok).toBe(true);
      expect(getAlbums(db)).toHaveLength(0);
    });

    it('returns false when album not found', () => {
      expect(deleteAlbum(db, 999)).toBe(false);
    });
  });

  // ── PATCH /api/albums/order ──────────────────────────────────────────────
  describe('reorderAlbums', () => {
    it('updates display_order for all albums', () => {
      const a = createAlbum(db, { name: 'A', date: '2025-01' });
      const b = createAlbum(db, { name: 'B', date: '2025-02' });
      reorderAlbums(db, [
        { id: a.id, display_order: 1 },
        { id: b.id, display_order: 0 },
      ]);
      const albums = getAlbums(db);
      expect(albums[0].name).toBe('B');
      expect(albums[1].name).toBe('A');
    });

    it('throws when not all album ids included', () => {
      const a = createAlbum(db, { name: 'A', date: '2025-01' });
      createAlbum(db, { name: 'B', date: '2025-02' });
      expect(() => reorderAlbums(db, [{ id: a.id, display_order: 0 }])).toThrow();
    });
  });
});
