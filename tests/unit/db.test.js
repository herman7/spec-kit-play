import { describe, it, expect, beforeEach } from 'vitest';
import { getTestDb, getAppDir, withTransaction } from '../../server/db.js';

describe('db.js', () => {
  let db;

  beforeEach(() => {
    db = getTestDb();
  });

  it('creates albums table with correct columns', () => {
    const cols = db.prepare('PRAGMA table_info(albums)').all().map((c) => c.name);
    expect(cols).toContain('id');
    expect(cols).toContain('name');
    expect(cols).toContain('date');
    expect(cols).toContain('display_order');
    expect(cols).toContain('cover_photo_id');
    expect(cols).toContain('created_at');
  });

  it('creates photos table with correct columns', () => {
    const cols = db.prepare('PRAGMA table_info(photos)').all().map((c) => c.name);
    expect(cols).toContain('id');
    expect(cols).toContain('album_id');
    expect(cols).toContain('file_path');
    expect(cols).toContain('thumb_path');
    expect(cols).toContain('filename');
    expect(cols).toContain('mime_type');
    expect(cols).toContain('file_size');
    expect(cols).toContain('added_at');
  });

  it('enforces foreign key constraint on photos.album_id', () => {
    expect(() => {
      db.prepare(
        'INSERT INTO photos (album_id, file_path, thumb_path, filename, mime_type, file_size) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(999, '/fake/path.jpg', '/fake/thumb.webp', 'test.jpg', 'image/jpeg', 1024);
    }).toThrow();
  });

  it('cascades delete from album to photos', () => {
    const { lastInsertRowid: albumId } = db
      .prepare('INSERT INTO albums (name, date, display_order) VALUES (?, ?, ?)')
      .run('Test', '2026-01', 0);
    db.prepare(
      'INSERT INTO photos (album_id, file_path, thumb_path, filename, mime_type, file_size) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(albumId, '/p/a.jpg', '/t/a.webp', 'a.jpg', 'image/jpeg', 100);

    db.prepare('DELETE FROM albums WHERE id = ?').run(albumId);
    const remaining = db.prepare('SELECT * FROM photos WHERE album_id = ?').all(albumId);
    expect(remaining).toHaveLength(0);
  });

  it('returns a fresh in-memory db each call to getTestDb()', () => {
    const db2 = getTestDb();
    db.prepare('INSERT INTO albums (name, date, display_order) VALUES (?, ?, ?)').run('A', '2026-01', 0);
    const { n } = db2.prepare('SELECT COUNT(*) as n FROM albums').get();
    expect(n).toBe(0);
  });

  it('getAppDir returns a non-empty string path', () => {
    expect(typeof getAppDir()).toBe('string');
    expect(getAppDir().length).toBeGreaterThan(0);
  });

  it('withTransaction rolls back changes on error', () => {
    db.prepare('INSERT INTO albums (name, date, display_order) VALUES (?, ?, ?)').run('X', '2026-01', 0);
    expect(() =>
      withTransaction(db, () => {
        db.prepare('INSERT INTO albums (name, date, display_order) VALUES (?, ?, ?)').run('Y', '2026-02', 1);
        throw new Error('forced rollback');
      })
    ).toThrow('forced rollback');
    const albums = db.prepare('SELECT * FROM albums').all();
    expect(albums).toHaveLength(1);
    expect(albums[0].name).toBe('X');
  });
});
