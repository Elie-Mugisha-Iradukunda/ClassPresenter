import Database from 'better-sqlite3';
import { getDatabase } from './db';

export function createSchema(): void {
  const database = getDatabase();

  const createTables = `
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS cohorts (
      id          TEXT PRIMARY KEY,
      name        TEXT NOT NULL,
      type        TEXT NOT NULL CHECK (type IN ('Day', 'Evening', 'Weekend')),
      schedule_date TEXT,
      schedule_time TEXT,
      room        TEXT,
      created_at  TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS decks (
      id          TEXT PRIMARY KEY,
      cohort_id   TEXT NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
      name        TEXT NOT NULL,
      file_path   TEXT NOT NULL,
      file_type   TEXT NOT NULL DEFAULT 'pdf',
      total_pages INTEGER DEFAULT 0,
      created_at  TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS progress (
      id            TEXT PRIMARY KEY,
      cohort_id     TEXT NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
      deck_id       TEXT NOT NULL REFERENCES decks(id) ON DELETE CASCADE,
      slide_number  INTEGER NOT NULL DEFAULT 0,
      updated_at    TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (cohort_id, deck_id)
    );

    CREATE TABLE IF NOT EXISTS timing_events (
      id           TEXT PRIMARY KEY,
      cohort_id    TEXT NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
      deck_id      TEXT NOT NULL REFERENCES decks(id) ON DELETE CASCADE,
      slide_number INTEGER NOT NULL,
      event_type   TEXT NOT NULL CHECK (event_type IN ('slide_active', 'pause', 'resume', 'idle')),
      duration_ms  INTEGER NOT NULL DEFAULT 0,
      created_at   TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS assignments (
      id          TEXT PRIMARY KEY,
      cohort_id   TEXT NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
      title       TEXT NOT NULL,
      description TEXT,
      release_date TEXT,
      due_date    TEXT,
      created_at  TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS schedules (
      id          TEXT PRIMARY KEY,
      cohort_id   TEXT NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
      day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
      start_time  TEXT NOT NULL,
      end_time    TEXT NOT NULL,
      event_date  TEXT,
      title       TEXT,
      description TEXT,
      remind      INTEGER NOT NULL DEFAULT 0,
      created_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS pdf_highlights (
      id          TEXT PRIMARY KEY,
      cohort_id   TEXT NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
      deck_id     TEXT NOT NULL REFERENCES decks(id) ON DELETE CASCADE,
      page_number INTEGER NOT NULL,
      color       TEXT NOT NULL DEFAULT '#fef08a',
      text        TEXT NOT NULL,
      rects_json  TEXT NOT NULL,
      created_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS slide_notes (
      id          TEXT PRIMARY KEY,
      deck_id     TEXT NOT NULL,
      page_number INTEGER NOT NULL,
      content     TEXT NOT NULL DEFAULT '',
      updated_at  TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (deck_id, page_number)
    );

    CREATE TABLE IF NOT EXISTS sync_outbox (
      id          TEXT PRIMARY KEY,
      table_name  TEXT NOT NULL,
      record_id   TEXT NOT NULL,
      operation   TEXT NOT NULL CHECK (operation IN ('insert', 'update', 'delete')),
      payload     TEXT NOT NULL,
      created_at  TEXT NOT NULL DEFAULT (datetime('now')),
      synced_at   TEXT,
      attempt_count INTEGER NOT NULL DEFAULT 0
    );

    CREATE INDEX IF NOT EXISTS idx_progress_cohort       ON progress(cohort_id);
    CREATE INDEX IF NOT EXISTS idx_progress_deck         ON progress(deck_id);
    CREATE INDEX IF NOT EXISTS idx_timing_events_cohort  ON timing_events(cohort_id);
    CREATE INDEX IF NOT EXISTS idx_timing_events_deck    ON timing_events(deck_id, slide_number);
    CREATE INDEX IF NOT EXISTS idx_assignments_cohort    ON assignments(cohort_id);
    CREATE INDEX IF NOT EXISTS idx_schedules_cohort      ON schedules(cohort_id);
    CREATE INDEX IF NOT EXISTS idx_sync_outbox_unsynced  ON sync_outbox(synced_at) WHERE synced_at IS NULL;
    CREATE INDEX IF NOT EXISTS idx_decks_cohort          ON decks(cohort_id);
    CREATE INDEX IF NOT EXISTS idx_pdf_highlights_deck   ON pdf_highlights(cohort_id, deck_id, page_number);
    CREATE INDEX IF NOT EXISTS idx_slide_notes_deck      ON slide_notes(deck_id);
  `;

  database.exec(createTables);

  // Backfill existing databases: add schedule_date/schedule_time if missing.
  // SQLite has no ALTER TABLE ... ADD COLUMN IF NOT EXISTS, so we check
  // pragma table_info first and only add when absent.
  const hasColumn = (table: string, column: string): boolean => {
    const info = database
      .prepare(`PRAGMA table_info(${table})`)
      .all() as Array<{ name: string }>;
    return info.some((col) => col.name === column);
  };

  if (!hasColumn('cohorts', 'schedule_date')) {
    database.prepare('ALTER TABLE cohorts ADD COLUMN schedule_date TEXT').run();
  }
  if (!hasColumn('cohorts', 'schedule_time')) {
    database.prepare('ALTER TABLE cohorts ADD COLUMN schedule_time TEXT').run();
  }
  if (!hasColumn('cohorts', 'room')) {
    database.prepare('ALTER TABLE cohorts ADD COLUMN room TEXT').run();
  }

  // Backfill schedules: dated events + optional title + reminder flag.
  if (!hasColumn('schedules', 'event_date')) {
    database.prepare('ALTER TABLE schedules ADD COLUMN event_date TEXT').run();
  }
  if (!hasColumn('schedules', 'title')) {
    database.prepare('ALTER TABLE schedules ADD COLUMN title TEXT').run();
  }
  if (!hasColumn('schedules', 'description')) {
    database.prepare('ALTER TABLE schedules ADD COLUMN description TEXT').run();
  }
  if (!hasColumn('schedules', 'remind')) {
    database.prepare('ALTER TABLE schedules ADD COLUMN remind INTEGER NOT NULL DEFAULT 0').run();
  }
}
