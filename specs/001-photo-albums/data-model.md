# Data Model: Photo Album Organizer

**Feature**: 001-photo-albums | **Date**: 2026-03-07

## Entities

### Album

Represents a named, dated collection of photos. Always flat — never nested.

| Field | Type | Constraints | Description |
|-------|------|-------------|-------------|
| `id` | INTEGER | PK, AUTOINCREMENT | Surrogate key |
| `name` | TEXT | NOT NULL | User-provided display name |
| `date` | TEXT | NOT NULL, format `YYYY-MM` | Month-level date for grouping |
| `display_order` | INTEGER | NOT NULL, DEFAULT 0 | Position in custom sort order |
| `cover_photo_id` | INTEGER | FK → photos.id, nullable, SET NULL on delete | Cover tile shown on main page |
| `created_at` | TEXT | NOT NULL, ISO 8601 UTC | Server-set creation timestamp |

**Validation rules**:
- `name` MUST be non-empty after trimming whitespace; maximum 200 characters.
- `date` MUST match `YYYY-MM` (year 1900–2099, month 01–12).
- `display_order` values MUST be unique within the albums table; gaps are permitted.

**State transitions**:
- On creation: `display_order` set to `MAX(display_order) + 1` across all albums.
- On reorder: bulk-update `display_order` for affected albums in a single transaction.
- On `cover_photo_id` photo deletion: SQLite `ON DELETE SET NULL` resets field; next
  album read returns null cover (client falls back to first photo or placeholder).

---

### Photo

Represents a single image file belonging to exactly one album.

| Field | Type | Constraints | Description |
|-------|------|-------------|-------------|
| `id` | INTEGER | PK, AUTOINCREMENT | Surrogate key |
| `album_id` | INTEGER | NOT NULL, FK → albums.id, CASCADE delete | Parent album |
| `file_path` | TEXT | NOT NULL, UNIQUE | Absolute path inside app photos dir |
| `thumb_path` | TEXT | NOT NULL | Absolute path inside app thumbs dir |
| `filename` | TEXT | NOT NULL | Original filename at upload time |
| `mime_type` | TEXT | NOT NULL | MIME type: `image/jpeg`, `image/png`, `image/heic` |
| `file_size` | INTEGER | NOT NULL | Bytes |
| `width` | INTEGER | nullable | Original image width in pixels |
| `height` | INTEGER | nullable | Original image height in pixels |
| `added_at` | TEXT | NOT NULL, ISO 8601 UTC | Server-set timestamp |

**Validation rules**:
- `mime_type` MUST be one of: `image/jpeg`, `image/png`, `image/heic`, `image/webp`.
- `file_size` MUST be > 0 and ≤ 50 MB (52,428,800 bytes).
- `file_path` and `thumb_path` MUST be within the app data directory (path traversal
  prevention).

**State transitions**:
- On add: server generates UUID, writes file + thumbnail, inserts record; if thumbnail
  generation fails the file is removed and a 422 error returned (no partial state).
- On move: `album_id` updated; `cover_photo_id` on the source album is cleared if this
  photo was the cover; no file system changes.
- On delete: database record removed first; then `unlink` called on `file_path` and
  `thumb_path`; if unlink fails the error is logged but the API returns 204 (orphaned
  files are acceptable; stale data is not).

---

## SQLite Schema

```sql
-- migrations/001_initial.sql

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS albums (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  name           TEXT    NOT NULL,
  date           TEXT    NOT NULL,
  display_order  INTEGER NOT NULL DEFAULT 0,
  cover_photo_id INTEGER REFERENCES photos(id) ON DELETE SET NULL,
  created_at     TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS photos (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  album_id   INTEGER NOT NULL REFERENCES albums(id) ON DELETE CASCADE,
  file_path  TEXT    NOT NULL UNIQUE,
  thumb_path TEXT    NOT NULL,
  filename   TEXT    NOT NULL,
  mime_type  TEXT    NOT NULL,
  file_size  INTEGER NOT NULL,
  width      INTEGER,
  height     INTEGER,
  added_at   TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_photos_album_id     ON photos(album_id);
CREATE INDEX IF NOT EXISTS idx_albums_display_order ON albums(display_order);
CREATE INDEX IF NOT EXISTS idx_albums_date          ON albums(date);
```

## Relationships

```text
Album ────< Photo
(1)        (many)

Album.cover_photo_id ──── Photo.id  (optional, nullable)
```

- One album contains zero or more photos.
- One photo belongs to exactly one album.
- An album's cover photo is a reference back into its own photo set (nullable).

## App Directory Layout

```text
~/.photo-albums/       # Created on server startup; gitignored
├── db.sqlite          # SQLite database file
├── photos/            # Stored original image files ({uuid}.{ext})
└── thumbs/            # Generated WebP thumbnails ({uuid}.webp)
```
