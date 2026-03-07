import { describe, it, expect, beforeEach } from 'vitest';
import { getTestDb } from '../../server/db.js';
import { getPhotos, deletePhoto, movePhoto } from '../../server/routes/photos.js';

function seedAlbum(db, name = 'Test') {
  const { lastInsertRowid } = db
    .prepare('INSERT INTO albums (name, date, display_order) VALUES (?, ?, ?)')
    .run(name, '2026-01', 0);
  return lastInsertRowid;
}

function seedPhoto(db, albumId, suffix = 'a') {
  const { lastInsertRowid } = db
    .prepare(
      'INSERT INTO photos (album_id, file_path, thumb_path, filename, mime_type, file_size) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(albumId, `/p/${suffix}.jpg`, `/t/${suffix}.webp`, `${suffix}.jpg`, 'image/jpeg', 1024);
  return lastInsertRowid;
}

describe('photos route handlers', () => {
  let db;

  beforeEach(() => {
    db = getTestDb();
  });

  describe('getPhotos', () => {
    it('returns empty array for album with no photos', () => {
      const albumId = seedAlbum(db);
      expect(getPhotos(db, albumId)).toEqual([]);
    });

    it('returns photos ordered by added_at ascending', () => {
      const albumId = seedAlbum(db);
      seedPhoto(db, albumId, 'a');
      seedPhoto(db, albumId, 'b');
      const photos = getPhotos(db, albumId);
      expect(photos).toHaveLength(2);
      expect(photos[0].filename).toBe('a.jpg');
    });

    it('returns null when album does not exist', () => {
      expect(getPhotos(db, 999)).toBeNull();
    });
  });

  describe('deletePhoto', () => {
    it('returns true and removes the photo', () => {
      const albumId = seedAlbum(db);
      const photoId = seedPhoto(db, albumId);
      expect(deletePhoto(db, photoId)).toBe(true);
      expect(getPhotos(db, albumId)).toHaveLength(0);
    });

    it('returns false when photo not found', () => {
      expect(deletePhoto(db, 999)).toBe(false);
    });
  });

  describe('movePhoto', () => {
    it('moves photo to target album', () => {
      const srcId = seedAlbum(db, 'Src');
      const dstId = seedAlbum(db, 'Dst');
      const photoId = seedPhoto(db, srcId);
      const photo = movePhoto(db, photoId, dstId);
      expect(photo.album_id).toBe(dstId);
      expect(getPhotos(db, srcId)).toHaveLength(0);
      expect(getPhotos(db, dstId)).toHaveLength(1);
    });

    it('returns null when photo not found', () => {
      const albumId = seedAlbum(db);
      expect(movePhoto(db, 999, albumId)).toBeNull();
    });

    it('returns null when target album not found', () => {
      const albumId = seedAlbum(db);
      const photoId = seedPhoto(db, albumId);
      expect(movePhoto(db, photoId, 999)).toBeNull();
    });
  });
});
