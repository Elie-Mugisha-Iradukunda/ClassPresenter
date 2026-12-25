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
      created_at  TEXT NOT NULL DEFAULT (datetime('now'))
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
  `;

  database.exec(createTables);
}
