import Database from 'better-sqlite3';
import { getDatabase } from './db';

/**
 * Execute a function inside a SQLite transaction.
 *
 * All database operations inside `fn` commit together, or roll back together
 * if anything throws. This enforces the transaction-safety rule from ADR-002:
 * every state change commits atomically with its sync outbox entry.
 *
 * Usage example:
 *
 *   atomic(() => {
 *     // 1. State change
 *     db.prepare('UPDATE progress SET slide_number = ? WHERE id = ?').run(5, progressId);
 *
 *   // 2. Outbox entry (so Feature #9 can sync this change to the cloud)
 *     db.prepare(
 *       'INSERT INTO sync_outbox (id, table_name, record_id, operation, payload) VALUES (?, ?, ?, ?, ?)'
 *     ).run(outboxId, 'progress', progressId, 'update', JSON.stringify({ slide_number: 5 }));
 *   });
 *
 * @param fn - Function that performs one or more database operations. Receives
 *             the database instance so you can run prepared statements.
 * @throws Any error thrown inside `fn` causes the entire transaction to roll back.
 */
export function atomic(fn: (db: Database.Database) => void): void {
  const database = getDatabase();
  const transaction = database.transaction(fn);
  transaction(database);
}
