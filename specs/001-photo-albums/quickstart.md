# Quickstart: Photo Album Organizer

**Feature**: 001-photo-albums | **Date**: 2026-03-07

## Prerequisites

- Node.js 20+ (`node --version`)
- npm 9+ (`npm --version`)
- Git

## Setup

```bash
# Clone and install dependencies
git clone <repo-url>
cd <repo-dir>
npm install
```

## Development

Start both the Vite dev server and the Node.js API server:

```bash
npm run dev
```

This runs:
- **Vite** on `http://localhost:5173` (frontend with hot reload)
- **Node.js server** on `http://localhost:3000` (API + file serving, auto-restarts on changes)

Open `http://localhost:5173` in your browser.

> **App data**: All photos, thumbnails, and the SQLite database are stored in
> `~/.photo-albums/`. This directory is created automatically on first run.

## Core Workflows

### Create your first album

1. Open `http://localhost:5173`
2. Click **"Create Album"**
3. Enter a name (e.g., "Summer 2025") and select a month/year
4. Click **Save** — the album appears on the main page

### Add photos to an album

1. Click an album to open it
2. Click **"Add Photos"**
3. Select one or more image files (JPEG, PNG, HEIC, WebP; max 50 MB each)
4. Photos appear as tiles once upload completes

### Reorder albums

On the main page, drag an album card to a new position and release.
The order is saved automatically.

**Keyboard alternative**: Tab to an album card, then use **Alt + ↑ / Alt + ↓** to
move it up or down.

### View a photo at full size

Click any photo tile inside an album to open the full-size preview.
Use **← →** arrow keys or the on-screen buttons to navigate between photos.
Press **Escape** to close the preview.

## Production Build

```bash
npm run build       # builds frontend to dist/
npm run start       # starts Node.js server (serves dist/ + API)
```

Open `http://localhost:3000`.

## Running Tests

```bash
# Unit tests (Vitest)
npm test

# Unit tests with coverage report
npm run test:coverage

# Integration tests (Playwright — requires a running app)
npm run build && npm run start &
npm run test:e2e

# All tests (unit + e2e) — used in CI
npm run test:all
```

## Linting

```bash
npm run lint        # ESLint check
npm run lint:fix    # Auto-fix where possible
```

## File Structure Overview

```text
src/                    # Frontend (Vite)
├── index.html          # Main page (album grid)
├── album.html          # Album view (photo tile grid)
├── css/
│   ├── tokens.css      # Design tokens
│   ├── main.css        # Global styles
│   ├── albums.css      # Album grid + DnD styles
│   └── photos.css      # Photo tile grid styles
└── js/
    ├── api.js           # REST API client
    ├── albums-page.js   # Main page logic
    ├── album-view-page.js # Album view logic
    ├── upload.js        # Photo upload handling
    └── ui/
        ├── modal.js     # Reusable modal
        ├── toast.js     # Notifications
        └── empty-state.js

server/                 # Backend (Node.js)
├── server.js           # HTTP server entry point
├── router.js           # URL routing
├── db.js               # SQLite connection + migrations
└── routes/
    ├── albums.js        # Album CRUD
    └── photos.js        # Photo CRUD + file serving

tests/
├── unit/               # Vitest unit tests
└── integration/        # Playwright E2E tests
```

## Troubleshooting

| Problem | Solution |
|---------|----------|
| Port 3000 already in use | `lsof -ti:3000 \| xargs kill` |
| Photos not appearing after add | Check `~/.photo-albums/photos/` exists and is writable |
| Thumbnails broken | Delete `~/.photo-albums/thumbs/` — they regenerate on next add |
| Database errors | Delete `~/.photo-albums/db.sqlite` to reset (loses all data) |
