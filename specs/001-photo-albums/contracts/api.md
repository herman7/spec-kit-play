# API Contract: Photo Album Organizer

**Feature**: 001-photo-albums | **Date**: 2026-03-07
**Base URL**: `http://localhost:3000`

All JSON responses use `Content-Type: application/json`.
All timestamps are ISO 8601 UTC strings (`YYYY-MM-DDTHH:MM:SSZ`).

---

## Error Response Format

All error responses follow this shape:

```json
{
  "error": {
    "code": "ALBUM_NOT_FOUND",
    "message": "Album with id 42 does not exist.",
    "hint": "Check the album id and try again."
  }
}
```

| Field | Description |
|-------|-------------|
| `code` | Machine-readable error code (UPPER_SNAKE_CASE) |
| `message` | Human-readable explanation of what failed and why |
| `hint` | Actionable instruction for the caller |

---

## Albums

### `GET /api/albums`

Returns all albums ordered by `display_order` ascending.

**Response 200**:
```json
[
  {
    "id": 1,
    "name": "Summer 2025",
    "date": "2025-07",
    "display_order": 0,
    "cover_url": "/serve/thumbs/abc123.webp",
    "photo_count": 47,
    "created_at": "2026-01-10T14:22:00Z"
  }
]
```

`cover_url` is null when the album has no photos.

---

### `POST /api/albums`

Creates a new album. `display_order` is set to `MAX(display_order) + 1`.

**Request body**:
```json
{
  "name": "Winter Holidays",
  "date": "2025-12"
}
```

**Validation**:
- `name`: required, non-empty string, max 200 chars.
- `date`: required, matches `/^\d{4}-(0[1-9]|1[0-2])$/`.

**Response 201**:
```json
{
  "id": 5,
  "name": "Winter Holidays",
  "date": "2025-12",
  "display_order": 4,
  "cover_url": null,
  "photo_count": 0,
  "created_at": "2026-03-07T09:00:00Z"
}
```

**Error codes**: `VALIDATION_ERROR` (400)

---

### `PUT /api/albums/:id`

Updates album `name` and/or `date`. Partial updates supported (omit unchanged fields).

**Request body**:
```json
{
  "name": "Winter Holidays 2025",
  "date": "2025-12"
}
```

**Response 200**: Full album object (same shape as GET item).

**Error codes**: `ALBUM_NOT_FOUND` (404), `VALIDATION_ERROR` (400)

---

### `DELETE /api/albums/:id`

Deletes album and all its photos (cascades via SQLite FK). Removes photo files and
thumbnails from disk.

**Response 204**: No body.

**Error codes**: `ALBUM_NOT_FOUND` (404)

---

### `PATCH /api/albums/order`

Bulk-updates `display_order` for all albums after a drag-and-drop reorder. All albums
MUST be included in the payload (full reorder, not partial).

**Request body**:
```json
[
  { "id": 3, "display_order": 0 },
  { "id": 1, "display_order": 1 },
  { "id": 2, "display_order": 2 }
]
```

**Validation**:
- Array MUST contain every album id currently in the database.
- `display_order` values MUST be unique within the request.

**Response 200**:
```json
{ "updated": 3 }
```

**Error codes**: `VALIDATION_ERROR` (400), `PARTIAL_IDS` (400 — not all album ids
included)

---

## Photos

### `GET /api/albums/:id/photos`

Returns all photos in an album ordered by `added_at` ascending.

**Response 200**:
```json
[
  {
    "id": 12,
    "album_id": 1,
    "filename": "IMG_4201.jpg",
    "thumb_url": "/serve/thumbs/def456.webp",
    "photo_url": "/serve/photos/def456.jpg",
    "width": 4032,
    "height": 3024,
    "file_size": 3145728,
    "added_at": "2026-03-07T10:05:00Z"
  }
]
```

**Error codes**: `ALBUM_NOT_FOUND` (404)

---

### `POST /api/albums/:id/photos`

Adds one or more photos to an album. Accepts `multipart/form-data` with one or more
`photo` file fields.

**Request**: `Content-Type: multipart/form-data`
- Field name: `photo` (repeatable for multiple files)
- Accepted MIME types: `image/jpeg`, `image/png`, `image/heic`, `image/webp`
- Maximum file size per photo: 50 MB

**Response 201**:
```json
[
  {
    "id": 13,
    "album_id": 1,
    "filename": "sunset.png",
    "thumb_url": "/serve/thumbs/ghi789.webp",
    "photo_url": "/serve/photos/ghi789.png",
    "width": 1920,
    "height": 1080,
    "file_size": 1048576,
    "added_at": "2026-03-07T10:10:00Z"
  }
]
```

**Error codes**: `ALBUM_NOT_FOUND` (404), `UNSUPPORTED_TYPE` (422), `FILE_TOO_LARGE`
(422), `THUMBNAIL_ERROR` (422 — file saved but thumbnail failed; file is rolled back)

---

### `DELETE /api/photos/:id`

Deletes a single photo. Removes the photo file and thumbnail from disk. If this photo
was the album's cover, `cover_photo_id` is set to null.

**Response 204**: No body.

**Error codes**: `PHOTO_NOT_FOUND` (404)

---

### `PATCH /api/photos/:id`

Moves a photo to a different album.

**Request body**:
```json
{ "album_id": 3 }
```

**Validation**: `album_id` MUST reference an existing album.

**Response 200**: Full photo object (same shape as GET list item).

**Error codes**: `PHOTO_NOT_FOUND` (404), `ALBUM_NOT_FOUND` (404), `VALIDATION_ERROR`
(400)

---

## File Serving

### `GET /serve/photos/:filename`

Streams the original photo file. `filename` is the UUID-based name stored in
`photos.file_path`.

**Response**: Binary image stream with appropriate `Content-Type` header.

**Error codes**: `PHOTO_NOT_FOUND` (404)

---

### `GET /serve/thumbs/:filename`

Streams the WebP thumbnail file.

**Response**: Binary image stream with `Content-Type: image/webp`.

**Error codes**: `PHOTO_NOT_FOUND` (404)

---

## Error Code Reference

| Code | HTTP Status | Meaning |
|------|-------------|---------|
| `VALIDATION_ERROR` | 400 | Request body fails validation |
| `PARTIAL_IDS` | 400 | Reorder payload missing album ids |
| `ALBUM_NOT_FOUND` | 404 | Album id does not exist |
| `PHOTO_NOT_FOUND` | 404 | Photo id or filename does not exist |
| `UNSUPPORTED_TYPE` | 422 | File MIME type not accepted |
| `FILE_TOO_LARGE` | 422 | File exceeds 50 MB limit |
| `THUMBNAIL_ERROR` | 422 | Thumbnail generation failed; upload rolled back |
| `INTERNAL_ERROR` | 500 | Unexpected server error |
