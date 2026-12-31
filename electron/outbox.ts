import Database from 'better-sqlite3';
import { getDatabase } from './db';

export interface OutboxEntry {
  id: string;
  table_name: string;
  record_id: string;
  operation: 'insert' | 'update' | 'delete';
  payload: string; // JSON serialised row data
  created_at: string;
  synced_at: string | null;
  attempt_count: number;
}

/**
 * List all outbox entries that have not yet been synced to the cloud.
 * Used by Feature #9 (cloud sync) to know what changes need uploading.
 *
 * Entries are ordered by created_at (oldest first) so changes are synced
 * in the order they were made.
 */
export function listPendingOutbox(): OutboxEntry[] {
  const database = getDatabase();

  const rows = database
    .prepare(
      `SELECT id, table_name, record_id, operation, payload, created_at, synced_at, attempt_count
       FROM sync_outbox
       WHERE synced_at IS NULL
       ORDER BY created_at ASC`
    )
    .all() as OutboxEntry[];

  return rows;
}

/**
 * Mark an outbox entry as synced after the cloud acknowledges it.
 * Sets synced_at to the current time.
 *
 * @param id - The outbox entry ID to mark as synced
 * @returns true if an entry was updated, false if no entry matched
 */
export function markSynced(id: string): boolean {
  const database = getDatabase();

  const result = database
    .prepare(
      `UPDATE sync_outbox
       SET synced_at = datetime('now')
       WHERE id = ? AND synced_at IS NULL`
    )
    .run(id) as Database.RunResult;

  return result.changes > 0;
}

/**
 * Insert a new outbox entry. Intended to be called inside an `atomic()`
 * transaction so the state change and the outbox entry commit together.
 *
 * @param database - The SQLite database instance (already inside a transaction)
 * @param entry - The outbox entry to insert (without created_at/synced_at/attempt_count)
 */
export function addOutboxEntry(
  database: Database.Database,
  entry: Omit<OutboxEntry, 'created_at' | 'synced_at' | 'attempt_count'>
): void {
  const id = entry.id;
  const now = new Date().toISOString();

  database
    .prepare(
      `INSERT INTO sync_outbox (id, table_name, record_id, operation, payload, created_at, synced_at, attempt_count)
       VALUES (?, ?, ?, ?, ?, ?, NULL, 0)`
    )
    .run(id, entry.table_name, entry.record_id, entry.operation, entry.payload, now);
}
