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
