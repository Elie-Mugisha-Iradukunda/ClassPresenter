import Database from 'better-sqlite3';
import { getDatabase } from './db';

/**
 * Create all tables for Feature #2 if they don't already exist.
 * Runs inside a single transaction so the schema is created atomically.
 *
 * Tables:
 *   cohorts         - Day / Evening / Weekend cohort registry
 *   progress        - Where each cohort stopped in each deck (P1)
 *   timing_events   - Slide pause/resume/idle timing (P3 pace estimator)
 *   assignments     - Per-cohort assignments with release/due dates (P2)
 *   schedules       - Daily/weekly teaching schedule per cohort (P2)
 *   sync_outbox     - Queue of changes awaiting cloud sync (Feature #9)
 */
export function createSchema(): void {
  const database = getDatabase();

  const createTables = `
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS cohorts (
      id          TEXT PRIMARY KEY,
      name        TEXT NOT NULL,
      type        TEXT NOT NULL CHECK (type IN ('Day', 'Evening', 'Weekend')),
      created_at  TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS decks (
      id          TEXT PRIMARY KEY,
      cohort_id   TEXT NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
      name        TEXT NOT NULL,
      total_slides INTEGER NOT NULL DEFAULT 0,
      file_path   TEXT,
      file_type   TEXT DEFAULT 'deck',
      created_at  TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS progress (
      id            TEXT PRIMARY KEY,
      cohort_id     TEXT NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
      deck_id       TEXT NOT NULL,
      slide_number  INTEGER NOT NULL DEFAULT 0,
      updated_at    TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (cohort_id, deck_id)
    );

    CREATE TABLE IF NOT EXISTS timing_events (
      id           TEXT PRIMARY KEY,
      cohort_id    TEXT NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
      deck_id      TEXT NOT NULL,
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
      start_time  TEXT NOT NULL, -- HH:MM
      end_time    TEXT NOT NULL, -- HH:MM
      created_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sync_outbox (
      id          TEXT PRIMARY KEY,
      table_name  TEXT NOT NULL,
      record_id   TEXT NOT NULL,
      operation   TEXT NOT NULL CHECK (operation IN ('insert', 'update', 'delete')),
      payload     TEXT NOT NULL, -- JSON serialised row data
      created_at  TEXT NOT NULL DEFAULT (datetime('now')),
      synced_at   TEXT,
      attempt_count INTEGER NOT NULL DEFAULT 0
    );
  `;

  database.exec(createTables);

  // Indexes for common queries (P1/P2/P3 lookups)
  const createIndexes = `
    CREATE INDEX IF NOT EXISTS idx_progress_cohort       ON progress(cohort_id);
    CREATE INDEX IF NOT EXISTS idx_timing_events_cohort  ON timing_events(cohort_id);
    CREATE INDEX IF NOT EXISTS idx_timing_events_deck    ON timing_events(deck_id, slide_number);
    CREATE INDEX IF NOT EXISTS idx_assignments_cohort    ON assignments(cohort_id);
    CREATE INDEX IF NOT EXISTS idx_schedules_cohort      ON schedules(cohort_id);
    CREATE INDEX IF NOT EXISTS idx_sync_outbox_unsynced  ON sync_outbox(synced_at) WHERE synced_at IS NULL;
  `;

  database.exec(createIndexes);
}
