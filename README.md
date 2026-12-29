# Class Presenter

**Offline-first desktop presenter and assignment tracker for lecturers.**

Class Presenter is an Electron desktop application built with React, TypeScript, and SQLite. It helps lecturers organize courses into cohorts, import PDF slide decks, present them (single screen, dual-screen with presenter console, or practice mode), and keep track of where every cohort stopped — plus assignments, schedules, reminders, and pace estimation.

## Features

| Area | Capabilities |
|------|-------------|
| **Cohorts** | Create and manage classes (Day / Evening / Weekend), with session date, time, and room. |
| **PDF Decks** | Import PDFs into a per-cohort managed folder; slide counts extracted automatically; present in-tab or in a dedicated window. |
| **Progress** | Per cohort × deck "last slide" resume point, persisted across the in-tab viewer and fullscreen presenter. |
| **Timing & Pace** | Records slide-active / pause / resume / idle events; estimates average ms-per-slide and remaining minutes with confidence levels. |
| **Assignments** | CRUD with release and due dates, overdue detection, and 7-day lookahead reminders. |
| **Schedules** | Weekly timetable per cohort (day of week + start/end time). |
| **Reminders** | Today's classes and upcoming/overdue assignments shown on the Home dashboard. |
| **PDF Viewer** | Scroll / single-page view, zoom (fit-width / fit-page / custom), text select & copy, drag-to-highlight with colors, highlights sidebar, highlights persisted per cohort × deck (source PDF not mutated). |
| **Presentation Mode** | Audience window (fullscreen on chosen display) + presenter console window, slide sync between windows, black/white blank screen, speaker notes per slide, HUD toggle, keyboard controls. |
| **Window Shell** | Frameless custom title bar, minimize/maximize/close, splash screen, app menu, CSP headers, security guards. |
| **Offline-First** | Local SQLite database (WAL mode); all state changes written to a `sync_outbox` table inside atomic transactions, ready for future cloud sync. |

## Tech Stack

- **Electron** — desktop shell (frameless main window, fullscreen audience window, presenter console)
- **React 19 + TypeScript** — renderer UI, strict mode
- **Vite** — dev server and production build
- **Tailwind CSS 4** — styling
- **better-sqlite3** — local SQLite database (WAL mode)
- **pdf.js** — PDF rendering in the viewer and audience window
- **pdf-lib** — PDF page-count extraction during import

## Project Structure

```
ClassPresenter/
├── electron/                 # Main process (Node/Electron)
│   ├── main.ts               # Window lifecycle, splash, IPC registration
│   ├── preload.ts            # contextBridge API exposed to renderer
│   ├── schema.ts             # SQLite schema + migrations
│   ├── db.ts / atomic.ts / outbox.ts  # DB connection, transactions, sync outbox
│   ├── security.ts / menu.ts            # Navigation guards, app menu
│   ├── ipc/                  # ipcMain handlers per domain
│   ├── adapters/sqlite/      # SQLite repository implementations
│   └── renderer/             # Fullscreen audience window + presenter console assets
├── src/                      # Renderer process (React)
│   ├── domain/               # Pure domain entities + repository interfaces + validation
│   ├── adapters/ipc/         # Renderer-side repository implementations (call electronAPI)
│   ├── ui/components/        # React tabs, presenters, deck/cohort/assignment managers
│   ├── types/electron-api.d.ts # TypeScript declaration for window.electronAPI
│   ├── App.tsx / main.tsx    # App entry, splash vs main window routing
│   └── index.css             # Tailwind imports + theme tokens
├── dist/                     # Vite production output (gitignored)
├── dist-electron/            # Compiled Electron main process (gitignored)
├── copy-assets.mjs           # Copies presenter HTML/JS and vendored pdf.js to dist-electron
├── package.json              # Scripts and dependencies
├── tsconfig.json             # Renderer TypeScript config
├── tsconfig.electron.json    # Main process TypeScript config
└── vite.config.mts           # Vite config + CSP plugin
```

## Getting Started

### Prerequisites
- Node.js (LTS recommended)
- npm

### Install dependencies
```bash
npm install
```

### Development mode
This starts Vite (port 5173) and Electron together:

```bash
npm run dev
```

A splash screen appears briefly, then the main window opens.

### Production build
```bash
npm run build
```

This cleans `dist` and `dist-electron`, compiles the Electron main process, builds the React renderer with Vite, and copies renderer assets (PDF presenter, presenter console, vendored pdf.js) into `dist-electron`.

### Available scripts

| Script | Purpose |
|--------|---------|
| `npm run dev` | Start Vite dev server + Electron in development |
| `npm run build` | Clean, compile Electron, build renderer, copy assets |
| `npm run build:renderer` | Vite production build only |
| `npm run build:electron` | Compile Electron main process (with `electron-rebuild`) |
| `npm run copy:assets` | Copy presenter HTML/JS and pdf.js to `dist-electron` |
| `npm run clean` | Remove `dist` and `dist-electron` |
| `npm run start` | Run Electron (expects a built app) |
| `npm run rebuild` | Run `electron-rebuild` for native modules |

## How It Works (Architecture)

The codebase uses a layered architecture so domain logic stays independent of Electron and React:

1. **Domain layer** (`src/domain/*`) — pure TypeScript interfaces, entity factories, and validation rules (e.g. `createCohort`, `computePace`, `isOverdue`). No Electron or React imports. Fully testable in Node.
2. **Repository interfaces** — each domain defines a repository interface (e.g. `CohortRepository`, `DeckRepository`, `ProgressRepository`).
3. **IPC adapters** (`src/adapters/ipc/*`) — renderer-side implementations that call `window.electronAPI`.
4. **Electron main process** (`electron/`) — `ipcMain` handlers delegate to SQLite repository implementations (`electron/adapters/sqlite/*`). All writes go through `atomic()` transactions that also append to the `sync_outbox` table for future cloud sync.
5. **Renderer UI** (`src/ui/components/*`) — React tabs and managers built on Tailwind CSS.

## Database

SQLite lives at `userData/class-presenter.sqlite`. Tables include:

- `cohorts` — classes (Day/Evening/Weekend, schedule, room)
- `decks` — imported PDF decks (per cohort, with file path and slide count)
- `progress` — last slide per cohort × deck (resume point)
- `timing_events` — slide_active / pause / resume / idle timing records
- `assignments` — assignments with release/due dates
- `schedules` — weekly timetable entries
- `pdf_highlights` — user highlights (page, color, text, rects) stored separately from the source PDF
- `slide_notes` — speaker notes per deck × page (presenter console)
- `sync_outbox` — queued changes for future cloud sync

## Notes

- PDFs are copied into a managed folder under the app's `userData` directory (`ClassPresenter/cohorts/<cohortId>/`) when imported.
- The deck `file_type` column currently defaults to `'pdf'`; the app is focused on PDF import and presentation.
- Standalone PDFs (opened without a cohort) can be viewed but are not tracked for progress or highlights.
- Packaging (`.msi`, `.dmg`, installer) is not yet configured; run from source via `npm run dev` or `npm run build && npm run start`.

## License

MIT