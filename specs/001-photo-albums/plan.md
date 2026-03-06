# Implementation Plan: Photo Album Organizer

**Branch**: `001-photo-albums` | **Date**: 2026-03-07 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `/specs/001-photo-albums/spec.md`

## Summary

A single-user local web application for organizing photos into flat, date-grouped
albums with drag-and-drop reordering. The frontend is built with Vite + vanilla
HTML/CSS/JS (zero frontend libraries). The backend is a minimal Node.js HTTP server
using built-in modules plus `better-sqlite3` for metadata and `sharp` for thumbnail
generation. Photos are stored on the local machine; no network upload ever occurs.

## Technical Context

**Language/Version**: JavaScript (ES2022+), HTML5, CSS3 — Node.js 20+ (runtime)
**Primary Dependencies**: Vite 5 (build/dev), `better-sqlite3` (SQLite), `sharp`
(thumbnail generation); no frontend libraries
**Storage**: SQLite at `~/.photo-albums/db.sqlite`; photos at
`~/.photo-albums/photos/`; WebP thumbnails at `~/.photo-albums/thumbs/`
**Testing**: Vitest (unit, ≥80% coverage), Playwright (integration E2E)
**Target Platform**: Desktop browser via `localhost`; requires Node.js 20+
**Project Type**: Local web application (Vite SPA + Node.js API server)
**Performance Goals**: Album main page with 20 albums loads ≤2s; album tile view
with 100 photos loads ≤3s; drag-and-drop response ≤100ms
**Constraints**: Offline-capable; images never leave local machine; minimal external
libraries (only `better-sqlite3`, `sharp`, `vite` as production/build deps)
**Scale/Scope**: Single user; hundreds to low-thousands of photos; ≤5 concurrent
requests (local use only)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

### Principle I — Code Quality ✅

- Vanilla JS (no framework) encourages explicit, single-responsibility modules.
- ESLint configured with `eslint:recommended` + no-unused-vars, max-complexity: 10.
- External dependencies: 3 production deps total (`better-sqlite3`, `sharp`, `vite`);
  each justified below in Complexity Tracking.
- Dead code policy enforced via ESLint `no-unused-vars` and CI lint gate.

### Principle II — Testing Standards ✅

- TDD: Vitest unit tests and Playwright integration tests written and committed as
  failing before any implementation code.
- Unit coverage target: ≥ 80% for `server/db.js`, `server/router.js`, and all
  `server/routes/` handlers.
- Integration tests: one Playwright spec per user story (5 specs for 5 stories).
- All tests deterministic: unit tests use in-memory SQLite (`:memory:`); Playwright
  tests run against a fresh database seeded by a test fixture.

### Principle III — UX Consistency ✅

- Single design token source (`src/css/tokens.css`); all components consume tokens.
- Error message template enforced across all UI surfaces:
  `[Action] failed because [reason]. [Actionable fix].`
- Drag-and-drop has keyboard alternative (Alt+↑/↓) for WCAG 2.1 AA compliance.
- Consistent confirmation modal used for all destructive actions (delete album, remove
  photo).
- WCAG 2.1 AA: focus-visible rings on all interactive elements; color contrast ≥ 4.5:1.

### Principle IV — Performance Requirements ✅

- Performance targets established in spec (SC-001 through SC-006) and cited above in
  Technical Context.
- Thumbnails generated once at add-time (320×320 WebP) to satisfy SC-003.
- Playwright performance test measures SC-001 (album locate time) and SC-003 (tile
  load time) and fails if thresholds are exceeded.
- No baseline yet (first feature); performance tests establish the baseline.

**Constitution Check result: PASS — proceed to Phase 0.**

## Project Structure

### Documentation (this feature)

```text
specs/001-photo-albums/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/
│   └── api.md           # REST API contract
└── tasks.md             # Phase 2 output (/speckit.tasks command)
```

### Source Code (repository root)

```text
src/                          # Frontend (Vite)
├── index.html                # Main page — album grid
├── album.html                # Album view — photo tile grid
├── css/
│   ├── tokens.css            # Design tokens (CSS custom properties)
│   ├── main.css              # Global reset + shared utilities
│   ├── albums.css            # Album grid + drag-and-drop styles
│   └── photos.css            # Photo tile grid + preview modal styles
└── js/
    ├── api.js                # Fetch wrapper (all REST calls)
    ├── albums-page.js        # Main page: album grid + DnD logic
    ├── album-view-page.js    # Album view: tile grid + photo preview
    ├── upload.js             # File selection + upload progress
    └── ui/
        ├── modal.js          # Reusable modal (forms + confirmation)
        ├── toast.js          # Notification toasts (error/success)
        └── empty-state.js    # Empty state component

server/                       # Backend (Node.js, no framework)
├── server.js                 # HTTP server entry point + static serving
├── router.js                 # URL pattern matching + method dispatch
├── db.js                     # SQLite connection + schema migration
└── routes/
    ├── albums.js             # Album CRUD handlers
    └── photos.js             # Photo add/remove/move + file serving handlers

migrations/
└── 001_initial.sql           # SQLite schema (applied by db.js on startup)

tests/
├── unit/                     # Vitest unit tests
│   ├── db.test.js
│   ├── albums.test.js
│   └── photos.test.js
└── integration/              # Playwright E2E tests
    ├── browse-albums.spec.js # User Story 1
    ├── view-photos.spec.js   # User Story 2
    ├── drag-and-drop.spec.js # User Story 3
    ├── manage-albums.spec.js # User Story 4
    └── add-photos.spec.js    # User Story 5

vite.config.js                # Vite config: MPA entry points + API proxy
vitest.config.js              # Vitest config: coverage thresholds
playwright.config.js          # Playwright config: baseURL, test timeout
.eslintrc.js                  # ESLint: recommended + complexity rules
package.json
```

**Structure Decision**: Single-project layout with clear frontend (`src/`) and
backend (`server/`) separation. No monorepo or sub-packages needed — the project is
a two-process local app that shares no compiled code between frontend and backend.

## Complexity Tracking

> Filled because two external production dependencies require justification per
> Constitution Principle I.

| Dependency | Why Needed | Simpler Alternative Rejected Because |
|------------|------------|--------------------------------------|
| `better-sqlite3` | SQLite access from Node.js | No stable built-in Node.js SQLite API on Node.js 20 LTS; `node:sqlite` is experimental and Node.js 22-only |
| `sharp` | Server-side thumbnail generation | No pure-JS image resizing library performs adequately for JPEG/HEIC at the sizes required; browser-side Canvas requires shipping full-res images first, violating SC-003 |
