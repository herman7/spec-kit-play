---

description: "Task list for Photo Album Organizer"
---

# Tasks: Photo Album Organizer

**Input**: Design documents from `/specs/001-photo-albums/`
**Prerequisites**: plan.md ✅, spec.md ✅, research.md ✅, data-model.md ✅, contracts/api.md ✅

**Tests**: Included per Constitution Principle II (TDD mandatory). Tests are written
first (Red) and MUST fail before implementation begins (Green → Refactor).

**Organization**: Tasks are grouped by user story to enable independent implementation
and testing of each story.

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel (different files, no incomplete-task dependencies)
- **[Story]**: Which user story this task belongs to (US1–US5)
- Include exact file paths in all descriptions

## Path Conventions

- Frontend: `src/` at repository root
- Backend: `server/` at repository root
- Tests: `tests/unit/`, `tests/integration/`
- Database migrations: `migrations/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization, tooling configuration

- [x] T001 Initialize npm project and install dependencies: `better-sqlite3`, `sharp`, `vite`, `vitest`, `@vitest/coverage-v8`, `playwright`, `@playwright/test`, `eslint` in `package.json`
- [x] T002 Create full directory structure per plan.md: `src/css/`, `src/js/ui/`, `server/routes/`, `migrations/`, `tests/unit/`, `tests/integration/`
- [x] T003 [P] Configure Vite for multi-page app with API proxy in `vite.config.js` (entry points: `src/index.html`, `src/album.html`; proxy `/api` and `/serve` → `localhost:3000`)
- [x] T004 [P] Configure ESLint in `.eslintrc.js` (`eslint:recommended`, `no-unused-vars`, `max-complexity: 10`, `no-console: warn`)
- [x] T005 [P] Configure Vitest with coverage thresholds in `vitest.config.js` (coverage ≥ 80% on `server/**`, exclude `tests/**`)
- [x] T006 [P] Configure Playwright in `playwright.config.js` (baseURL: `http://localhost:5173`, timeout: 10 000 ms, retries: 0)
- [x] T007 [P] Add npm scripts to `package.json`: `dev`, `build`, `start`, `test`, `test:coverage`, `test:e2e`, `test:all`, `lint`, `lint:fix`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story begins

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [x] T008 [P] Write SQLite schema migration `migrations/001_initial.sql` (albums and photos tables, indexes — exact schema from data-model.md)
- [x] T009 Write failing Vitest unit tests for `server/db.js` in `tests/unit/db.test.js` (test: migration runs, tables exist, in-memory helper returns fresh db)
- [x] T010 Implement `server/db.js`: open/create `~/.photo-albums/db.sqlite`, run `001_initial.sql`, export `getDb()` and `getTestDb()` using `better-sqlite3` (depends on T008, T009)
- [x] T011 [P] Implement `server/router.js`: URL pattern matching with method dispatch, path parameter extraction (e.g. `/api/albums/:id`), return 404 for unmatched routes
- [x] T012 Implement `server/server.js`: `node:http` server on port 3000, wire router for `/api/*` and `/serve/*`, serve `dist/` static files in production mode (depends on T010, T011)
- [x] T013 [P] Create design tokens in `src/css/tokens.css`: color palette, spacing scale (4 px base), typography scale, border radii, box shadows, transition durations
- [x] T014 [P] Create global reset and shared utilities in `src/css/main.css`: box-sizing reset, focus-visible ring, body font, `.visually-hidden` for accessibility, `.btn` base style
- [x] T015 [P] Implement REST client in `src/js/api.js`: `get`, `post`, `put`, `patch`, `del` functions wrapping `fetch`, parse JSON, throw typed error objects with `code` + `message` + `hint`
- [x] T016 [P] Implement toast notification component in `src/js/ui/toast.js`: `showToast(type, message)` where type ∈ `success | error | info`; auto-dismiss after 5 s; ARIA live region
- [x] T017 [P] Implement reusable modal component in `src/js/ui/modal.js`: `openModal({ title, body, actions })`, `closeModal()`, focus trap, Escape to close, confirmation variant
- [x] T018 [P] Implement empty state component in `src/js/ui/empty-state.js`: `renderEmptyState(container, { icon, message, action })` — used for no-albums and no-photos states

**Checkpoint**: Foundation ready — user story implementation can begin in parallel

---

## Phase 3: User Story 1 — Browse Albums by Date (Priority: P1) 🎯 MVP

**Goal**: Users see all albums on the main page grouped under `YYYY-MM` date headings in
reverse-chronological order. Each album card shows its name and cover thumbnail.

**Independent Test**: Seed the database with albums across 3 date periods, open
`http://localhost:5173`, confirm date headings render in reverse-chronological order
with album names and thumbnails visible. Empty state visible when no albums exist.

### Tests for User Story 1 ⚠️ Write FIRST — ensure they FAIL before implementation

- [x] T019 [P] [US1] Write failing Playwright spec in `tests/integration/browse-albums.spec.js` covering: albums grouped by date headings, reverse-chronological order, cover thumbnail visible, empty state when no albums
- [x] T020 [P] [US1] Write failing Vitest unit tests for `GET /api/albums` handler in `tests/unit/albums.test.js` (returns sorted array, cover_url constructed, photo_count correct)

### Implementation for User Story 1

- [x] T021 [P] [US1] Implement `GET /api/albums` handler in `server/routes/albums.js`: query all albums ordered by `display_order` ASC, join cover photo for `thumb_path`, compute `photo_count`, return JSON array
- [x] T022 [US1] Create main page HTML structure in `src/index.html`: header with app title and "Create Album" button, `<main id="album-grid">` container, link `tokens.css`, `main.css`, `albums.css`, `albums-page.js` as module
- [x] T023 [P] [US1] Create album grid and card styles in `src/css/albums.css`: CSS Grid layout (`auto-fill, minmax(220px, 1fr)`), album card with cover image, name, date badge; date heading style; hover/focus state using design tokens
- [x] T024 [US1] Implement `src/js/albums-page.js`: on load call `api.get('/api/albums')`, group albums by `date` field, render date headings + album cards in reverse-chronological order, wire empty-state for zero albums, navigate to `album.html?id=N` on card click (depends on T019–T023, T015–T018)

**Checkpoint**: US1 complete — main page shows date-grouped albums independently

---

## Phase 4: User Story 2 — View Photos Within an Album (Priority: P2)

**Goal**: Clicking an album navigates to a dedicated page that shows all its photos as
uniform thumbnail tiles in a responsive CSS Grid. Clicking a tile opens a full-size
preview with left/right navigation. Back button returns to main page.

**Independent Test**: Seed an album with 10 photos, open `album.html?id=N`, verify tile
grid renders thumbnails, click one tile and confirm full-size preview opens with
navigation arrows and Escape-to-close.

### Tests for User Story 2 ⚠️ Write FIRST — ensure they FAIL before implementation

- [x] T025 [P] [US2] Write failing Playwright spec in `tests/integration/view-photos.spec.js` covering: tile grid renders for seeded album, progressive scroll loads more, empty state for empty album, click tile opens preview, Escape closes preview, back navigation preserves scroll
- [x] T026 [P] [US2] Write failing Vitest unit tests for `GET /api/albums/:id/photos` and `GET /serve/*` handlers in `tests/unit/photos.test.js`

### Implementation for User Story 2

- [x] T027 [P] [US2] Implement `GET /api/albums/:id/photos` handler in `server/routes/photos.js`: validate album exists (404 if not), query photos by `album_id` ordered by `added_at` ASC, return JSON array with `thumb_url` and `photo_url` constructed from filenames
- [x] T028 [US2] Create album view HTML structure in `src/album.html`: back button, album title header, `<main id="photo-grid">` container, hidden `<dialog id="preview-modal">` for full-size view, link stylesheets and `album-view-page.js` as module
- [x] T029 [P] [US2] Create photo tile grid and preview modal styles in `src/css/photos.css`: CSS Grid tile layout (`auto-fill, minmax(180px, 1fr)`), square aspect-ratio tiles with `object-fit: cover`, preview modal overlay, navigation button styles
- [x] T030 [US2] Implement `src/js/album-view-page.js`: read album id from `URLSearchParams`, fetch album info + photos via API, render tile grid, implement preview modal with keyboard navigation (← →, Escape), wire empty-state, wire back button (depends on T025–T029, T015–T018)

**Checkpoint**: US1 + US2 both independently functional

---

## Phase 5: User Story 3 — Reorder Albums via Drag and Drop (Priority: P3)

**Goal**: On the main page, users drag album cards to new positions. The order persists
after page refresh. Keyboard alternative (Alt+↑ / Alt+↓) moves albums for WCAG AA.

**Independent Test**: With 5 albums seeded, drag album at position 1 to position 4,
refresh the page, confirm the new order persists. Tab to an album card, press Alt+↓
twice, confirm order updated.

### Tests for User Story 3 ⚠️ Write FIRST — ensure they FAIL before implementation

- [x] T031 [P] [US3] Write failing Playwright spec in `tests/integration/drag-and-drop.spec.js` covering: drag reorder persists after refresh, invalid drop zone returns album to origin, keyboard Alt+↑/↓ updates order
- [x] T032 [P] [US3] Write failing Vitest unit tests for `PATCH /api/albums/order` handler in `tests/unit/albums.test.js` (validates full id set, rejects partial, updates display_order atomically)

### Implementation for User Story 3

- [x] T033 [P] [US3] Implement `PATCH /api/albums/order` handler in `server/routes/albums.js`: validate all album ids present, bulk-update `display_order` in a single SQLite transaction, return `{ updated: N }`
- [x] T034 [US3] Add DnD logic to `src/js/albums-page.js`: attach `dragstart`, `dragover`, `dragenter`, `dragleave`, `drop` listeners to album cards, compute new order on drop, call `api.patch('/api/albums/order', newOrder)`, re-render grid on success (depends on T031–T033, T024)
- [x] T035 [P] [US3] Add keyboard move alternative in `src/js/albums-page.js`: `keydown` listener for `Alt+ArrowUp` / `Alt+ArrowDown` on focused album cards, same reorder API call as DnD
- [x] T036 [P] [US3] Add DnD visual feedback styles to `src/css/albums.css`: `.dragging` opacity + scale transform, `.drag-over` border highlight, smooth `transition` using token values

**Checkpoint**: US1 + US2 + US3 all independently functional

---

## Phase 6: User Story 4 — Create and Manage Albums (Priority: P4)

**Goal**: Users create albums (name + YYYY-MM date), rename them, and delete them with
confirmation. The interface provides no mechanism to nest albums.

**Independent Test**: Click "Create Album", submit name "Test" and date "2026-01", verify
card appears under January 2026. Rename it to "Renamed", verify update. Delete with
confirmation, verify removal. No nesting option anywhere in UI.

### Tests for User Story 4 ⚠️ Write FIRST — ensure they FAIL before implementation

- [x] T037 [P] [US4] Write failing Playwright spec in `tests/integration/manage-albums.spec.js` covering: create album appears in grid, rename updates card, delete requires confirmation and removes card, dismiss confirmation cancels delete, no nesting option exists
- [x] T038 [P] [US4] Write failing Vitest unit tests for `POST`, `PUT`, `DELETE /api/albums/:id` handlers in `tests/unit/albums.test.js` (validation, 404 handling, cascade delete)

### Implementation for User Story 4

- [x] T039 [P] [US4] Implement `POST /api/albums` handler in `server/routes/albums.js`: validate `name` (non-empty, ≤200 chars) and `date` (`YYYY-MM` format), set `display_order` to `MAX + 1`, return 201 with created album
- [x] T040 [P] [US4] Implement `PUT /api/albums/:id` handler in `server/routes/albums.js`: validate same rules as POST, return 404 if not found, return 200 with updated album
- [x] T041 [P] [US4] Implement `DELETE /api/albums/:id` handler in `server/routes/albums.js`: return 404 if not found, delete album (SQLite CASCADE removes photos), `unlink` all photo + thumb files, return 204
- [x] T042 [US4] Add create-album flow in `src/js/albums-page.js`: "Create Album" button → `openModal` with name/date form → `api.post('/api/albums', data)` on submit → append card to grid → `showToast('success', ...)` (depends on T037–T041, T017, T016)
- [x] T043 [US4] Add rename-album flow in `src/js/albums-page.js`: kebab menu "Rename" on each card → `openModal` pre-filled → `api.put('/api/albums/:id', data)` → update card title in DOM
- [x] T044 [US4] Add delete-album flow in `src/js/albums-page.js`: kebab menu "Delete" → confirmation `openModal` → `api.del('/api/albums/:id')` on confirm → remove card from DOM → `showToast('success', ...)`

**Checkpoint**: US1–US4 all independently functional

---

## Phase 7: User Story 5 — Add and Move Photos (Priority: P5)

**Goal**: Users add photos to an album by selecting local image files. Per-file upload
progress is shown. Users can remove or move individual photos. Unsupported file types
and oversized files produce actionable error toasts.

**Independent Test**: Open an album, click "Add Photos", select 3 JPEGs, confirm
progress indicator shows per-file, confirm 3 tiles appear. Remove one photo with
confirmation. Move one photo to a second album, confirm it disappears from current
and appears in target.

### Tests for User Story 5 ⚠️ Write FIRST — ensure they FAIL before implementation

- [x] T045 [P] [US5] Write failing Playwright spec in `tests/integration/add-photos.spec.js` covering: upload 3 files → 3 tiles appear, progress indicator shown, unsupported type rejected with toast, file > 50 MB rejected, remove photo with confirmation, move photo to another album
- [x] T046 [P] [US5] Write failing Vitest unit tests for `POST /api/albums/:id/photos`, `DELETE /api/photos/:id`, `PATCH /api/photos/:id` handlers in `tests/unit/photos.test.js`

### Implementation for User Story 5

- [x] T047 [P] [US5] Implement `POST /api/albums/:id/photos` handler in `server/routes/photos.js`: parse `multipart/form-data` using `node:stream` (no library), validate MIME type and file size (≤52 428 800 bytes), write file to `~/.photo-albums/photos/{uuid}.{ext}`, generate 320×320 WebP thumbnail via `sharp` to `~/.photo-albums/thumbs/{uuid}.webp`, insert photo record, return 201 array
- [x] T048 [P] [US5] Implement `DELETE /api/photos/:id` handler in `server/routes/photos.js`: return 404 if not found, delete DB record, `unlink` file + thumb (log errors but return 204), clear `cover_photo_id` on parent album if needed
- [x] T049 [P] [US5] Implement `PATCH /api/photos/:id` handler in `server/routes/photos.js`: validate target `album_id` exists, update `album_id`, return 200 with updated photo
- [x] T050 [P] [US5] Implement `GET /serve/photos/:filename` and `GET /serve/thumbs/:filename` handlers in `server/routes/photos.js`: resolve path within app data dir (block traversal), stream file with correct `Content-Type`, return 404 if file absent
- [x] T051 [US5] Implement `src/js/upload.js`: `<input type="file" multiple accept="image/*">` trigger, per-file `fetch` POST with `FormData`, emit `progress` events per file, return resolved photo objects array (depends on T045–T050, T015)
- [x] T052 [US5] Integrate add-photos flow in `src/js/album-view-page.js`: "Add Photos" button → `upload.js` → show per-file progress bar in grid → append new tiles on completion → `showToast` on file-level errors (depends on T051, T030, T016)
- [x] T053 [P] [US5] Add remove-photo and move-photo flows in `src/js/album-view-page.js`: photo tile kebab menu with "Remove" (confirmation modal → `api.del` → tile removed) and "Move to Album" (album picker modal → `api.patch` → tile removed from current view)

**Checkpoint**: All 5 user stories independently functional

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Quality, accessibility, and validation across all stories

- [x] T054 Run quickstart.md end-to-end validation: follow every step from "Create your first album" through "View a photo at full size" and confirm each step succeeds
- [x] T055 [P] Verify WCAG 2.1 AA compliance: check all interactive elements have `:focus-visible` ring in `src/css/main.css`, verify color contrast ratio ≥ 4.5:1 for all token combinations in `src/css/tokens.css`
- [x] T056 [P] Implement album cover photo management in `server/routes/photos.js` and `server/routes/albums.js`: set `cover_photo_id` to first inserted photo when album has none, clear on last photo deletion
- [x] T057 [P] Verify actionable error message format across all toast calls in `src/js/albums-page.js`, `src/js/album-view-page.js`, `src/js/upload.js`: format must be `[Action] failed because [reason]. [Fix].`
- [x] T058 [P] Run ESLint (`npm run lint`) on all `src/**` and `server/**` files and fix every violation to zero errors
- [x] T059 [P] Run Vitest coverage (`npm run test:coverage`) and fix coverage gaps to reach ≥ 80% on all `server/**` modules
- [ ] T060 [P] Run full Playwright suite (`npm run test:e2e`) against production build (`npm run build && npm run start`) and confirm all 5 integration specs pass green

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately
- **Foundational (Phase 2)**: Depends on Setup (T001–T007) complete — BLOCKS all user stories
- **US1 (Phase 3)**: Depends on Foundational complete — no other story dependency
- **US2 (Phase 4)**: Depends on Foundational complete — no dependency on US1
- **US3 (Phase 5)**: Depends on Foundational + US1 complete (extends albums-page.js)
- **US4 (Phase 6)**: Depends on Foundational + US1 complete (extends albums-page.js)
- **US5 (Phase 7)**: Depends on Foundational + US2 complete (extends album-view-page.js)
- **Polish (Phase 8)**: Depends on all desired user stories complete

### User Story Dependencies

- **US1 (P1)**: Starts after Foundational — no story dependencies
- **US2 (P2)**: Starts after Foundational — no dependency on US1 (separate page)
- **US3 (P3)**: Extends US1's `albums-page.js` — MUST complete US1 first
- **US4 (P4)**: Extends US1's `albums-page.js` — MUST complete US1 first
- **US5 (P5)**: Extends US2's `album-view-page.js` — MUST complete US2 first

### Within Each User Story

- Tests MUST be written and committed as failing BEFORE implementation begins
- Models/schema before route handlers
- Route handlers before page JS
- Page JS before CSS polish
- Story complete and independently verified before moving to next priority

### Parallel Opportunities

- All Phase 1 tasks T003–T007 run in parallel after T002
- Phase 2: T008, T011, T013–T018 can all start in parallel; T009 needs T008; T010 needs T009; T012 needs T010+T011
- After Foundational: US1 (Phase 3) and US2 (Phase 4) can start in parallel
- After US1: US3 (Phase 5) and US4 (Phase 6) can start in parallel
- After US2: US5 (Phase 7) can start
- All [P]-marked tasks within each phase can start together

---

## Parallel Execution Examples

### Setup Phase (Phase 1)

```bash
# After T001 + T002:
Task: "Configure Vite MPA in vite.config.js"          # T003
Task: "Configure ESLint in .eslintrc.js"              # T004
Task: "Configure Vitest in vitest.config.js"          # T005
Task: "Configure Playwright in playwright.config.js"  # T006
Task: "Add npm scripts to package.json"               # T007
```

### User Story 1 (Phase 3)

```bash
# Start together after Foundational complete:
Task: "Write failing Playwright spec in tests/integration/browse-albums.spec.js"  # T019
Task: "Write failing Vitest unit tests for GET /api/albums in tests/unit/albums.test.js"  # T020
Task: "Implement GET /api/albums handler in server/routes/albums.js"  # T021
Task: "Create album grid styles in src/css/albums.css"  # T023

# Then sequentially:
Task: "Create main page HTML in src/index.html"  # T022
Task: "Implement albums-page.js"  # T024
```

### User Story 3 + 4 in Parallel (after US1)

```bash
# Developer A works on US3 (Drag and Drop):
Task: "Write failing Playwright spec in tests/integration/drag-and-drop.spec.js"  # T031
Task: "Implement PATCH /api/albums/order in server/routes/albums.js"  # T033

# Developer B works on US4 (Album Management):
Task: "Write failing Playwright spec in tests/integration/manage-albums.spec.js"  # T037
Task: "Implement POST /api/albums in server/routes/albums.js"  # T039
```

---

## Implementation Strategy

### MVP First (User Stories 1 + 2 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational
3. Complete Phase 3: User Story 1 (album grid)
4. Complete Phase 4: User Story 2 (photo tile view)
5. **STOP and VALIDATE**: Both stories testable with pre-seeded data
6. Demo: open main page → see albums → click → see photo tiles → full preview

### Incremental Delivery

1. Setup + Foundational → infrastructure ready
2. Add US1 → date-grouped album browser (MVP!)
3. Add US2 → photo tile viewer
4. Add US3 → drag-and-drop reordering
5. Add US4 → create/rename/delete albums
6. Add US5 → add/remove/move photos
7. Polish → accessibility, lint, coverage, performance

### Parallel Team Strategy

With 2 developers after Foundational phase:
- **Developer A**: US1 → US3 → US4 (all extend albums-page.js)
- **Developer B**: US2 → US5 (all extend album-view-page.js)

---

## Notes

- `[P]` = different files, no blocking dependencies within phase
- `[USN]` = maps task to user story for traceability
- Tests MUST fail before implementation (Red → Green → Refactor)
- Commit after each task or logical group using atomic commits
- Stop at any phase checkpoint to validate story independently
- Phase 8 is non-optional: linting, coverage, and WCAG checks are constitution-mandated
