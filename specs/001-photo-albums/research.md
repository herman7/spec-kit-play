# Research: Photo Album Organizer

**Feature**: 001-photo-albums | **Date**: 2026-03-07

## Decision Log

---

### D-01: Application Architecture

**Decision**: Local Node.js HTTP server (built-in `node:http`) + Vite frontend SPA.

**Rationale**: The "images not uploaded anywhere" constraint means no remote server.
Running a Node.js process locally satisfies SQLite access, thumbnail generation, and
image serving — all without any cloud dependency. Vite handles the frontend dev server
and production build. In production, the Node.js server also serves the Vite-built
static assets from `dist/`.

**Constraint interpretation**: "Images are not uploaded anywhere" = photos are never
sent to a remote server. The local Node.js process (same machine as the user) stores
photos in an app-managed local directory (`~/.photo-albums/photos/`). This is local
storage, not a server upload.

**Alternatives considered**:
- Electron + Vite — rejected: Electron is a heavyweight dependency; the user specified
  minimal libraries.
- Pure browser SPA (sql.js + File System Access API) — rejected: sql.js is a significant
  dependency; File System Access API has limited browser support and cannot provide
  absolute file paths to a server.
- Express + Vite — evaluated; Express rejected in favour of built-in `node:http` to
  keep external dependencies at an absolute minimum (see D-05).

---

### D-02: Frontend Rendering Strategy

**Decision**: Multi-page application (MPA) with two Vite-managed HTML entry points.

- `src/index.html` — main page (album grid)
- `src/album.html` — album view (photo tile grid)

**Rationale**: Two distinct screens with different layouts and JS behaviour map cleanly
to two HTML pages. No client-side router is needed, which eliminates a library
dependency and simplifies navigation to a single `location.href` call.

**Alternative**: SPA with hash/history routing — rejected; adds a custom router or
router library without meaningful benefit for a two-screen application.

---

### D-03: Drag-and-Drop

**Decision**: Native HTML5 Drag and Drop API (`dragstart`, `dragover`, `drop` events)
with a keyboard accessibility fallback.

**Rationale**: Zero external dependencies; well-supported in all target desktop browsers
(Chrome, Firefox, Safari, Edge). The API is sufficient for reordering album cards in a
flat list.

**Keyboard fallback (WCAG 2.1 AA)**: Albums expose "Move up" / "Move down" buttons
visible on focus, allowing keyboard-only users to reorder without drag-and-drop.

**Alternative**: SortableJS — rejected (external library, violates minimal-library
constraint). Pointer Events API — rejected (more verbose without benefit over HTML5 DnD
for this use case).

---

### D-04: SQLite Binding

**Decision**: `better-sqlite3` (synchronous Node.js SQLite binding).

**Rationale**: Synchronous API avoids async/await overhead in simple CRUD handlers.
It is the most widely adopted, well-maintained Node.js SQLite binding. No separate
SQLite process; embedded in-process.

**Alternative**: `node:sqlite` (Node.js 22+ experimental built-in) — promising but not
stable on Node.js 20 LTS, which is the minimum supported runtime. Revisit when Node.js
22 becomes LTS.

**Dependency justification** (Constitution Principle I): `better-sqlite3` is the
minimal viable mechanism for SQLite access from Node.js. No pure-JS alternative with
comparable reliability exists.

---

### D-05: Backend HTTP Server

**Decision**: Node.js built-in `node:http` module with a hand-written URL router
(~40 lines, pattern-matched against `req.method` + `req.url`).

**Rationale**: The API surface is small (~10 routes). A custom router is simpler than
adding Express as a dependency. It aligns with the user's "minimal libraries" constraint
and the constitution's requirement that every dependency be justified.

**Alternative**: Express — rejected (external library not justified for <10 routes);
Fastify — rejected (same reason).

---

### D-06: Thumbnail Generation

**Decision**: `sharp` library for server-side thumbnail generation at photo-add time.

- Thumbnails generated once, stored in `~/.photo-albums/thumbs/{uuid}.webp`.
- Thumbnail size: 320 × 320 px, object-fit cover.

**Rationale**: No viable pure-JS alternative for efficient server-side JPEG/PNG/HEIC
decoding and resizing. `sharp` is the industry-standard Node.js image processing
library; its API surface used here (resize + convert to WebP) is minimal.

**Dependency justification** (Constitution Principle I): Image resizing is a
fundamental requirement for the tile view performance goal (SC-003). Without thumbnails,
loading 100 full-resolution photos would exceed the 3-second budget.

**Alternative**: Browser-side Canvas thumbnail — rejected; requires shipping full-res
images to the browser before thumbnailing, defeating the purpose.

---

### D-07: Dev Workflow

**Decision**: Two concurrent npm scripts using the `&` operator in `package.json`:

```json
"dev": "node --watch server/server.js & vite"
```

- Vite dev server on port 5173, proxies `/api/*` and `/serve/*` to port 3000.
- Node.js server on port 3000 with `--watch` for auto-restart on changes.

**Rationale**: Avoids the `concurrently` package dependency. Vite's built-in proxy
(`server.proxy` in `vite.config.js`) handles API forwarding with zero CORS issues
during development.

**Production**: `vite build` outputs to `dist/`; Node.js server serves `dist/` as
static files in addition to the API.

---

### D-08: CSS Architecture

**Decision**: Plain CSS with CSS custom properties as a design token system.

- `src/css/tokens.css` — all design tokens (colors, spacing scale, typography, border
  radii, shadows).
- `src/css/main.css` — global reset and shared utilities.
- `src/css/albums.css` — album grid and drag-and-drop visual states.
- `src/css/photos.css` — photo tile grid and preview modal.

**Rationale**: CSS custom properties replace what would otherwise be a Sass/Less
dependency. Grid layout (`display: grid; grid-template-columns: repeat(auto-fill,
minmax(200px, 1fr))`) requires no library for the tile view.

**WCAG compliance**: All interactive elements have visible focus indicators (`:focus-
visible` ring); color contrast ratio ≥ 4.5:1 verified against token values.

---

### D-09: Testing Strategy

**Decision**:

| Scope | Tool | Target |
|-------|------|--------|
| Unit | Vitest | `server/db.js`, route handlers, JS utility functions |
| Integration | Playwright | All 5 user journeys from spec.md |
| Performance | Playwright `page.metrics()` | SC-001, SC-003 benchmarks |

- Unit tests run against an in-memory SQLite database (`:memory:`) via `better-sqlite3`.
- Playwright tests start the full app (server + Vite build) before the test suite.
- Coverage target: ≥ 80% for all server-side modules (Constitution Principle II).
- Tests written before implementation (TDD): failing tests committed first.

---

### D-10: Photo Storage

**Decision**: Photos stored in `~/.photo-albums/photos/{uuid}.{ext}` on first add.

- Original filename preserved in SQLite metadata.
- Thumbnails at `~/.photo-albums/thumbs/{uuid}.webp`.
- Both directories created on server startup if absent.

**Rationale**: Storing photos in an app-managed local directory ensures the app
controls file presence. "Not uploaded anywhere" is satisfied because no network
transfer occurs — the local server writes to the same machine's filesystem.

**Alternative**: Reference original file path only (no copy) — rejected; if the user
moves or renames the original file, the app breaks with no recovery path.

---

## Resolved Unknowns from Technical Context

All fields were determinable from the user's input and spec; no items remain
as NEEDS CLARIFICATION.
