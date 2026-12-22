import Database from 'better-sqlite3';
import path from 'node:path';

let db: Database.Database | null = null;

/**
 * Initialize the SQLite database at the given path.
 * Safe to call multiple times — returns the same instance.
 */
export function initDatabase(dbPath: string): Database.Database {
  if (db) return db;

  db = new Database(dbPath);

  // WAL mode: better concurrent read performance, more crash-resistant
  db.pragma('journal_mode = WAL');

  return db;
}

/**
 * Get the initialized database instance.
 * Throws if initDatabase hasn't been called yet.
 */
export function getDatabase(): Database.Database {
  if (!db) {
    throw new Error('Database not initialized. Call initDatabase() first.');
  }
  return db;
}

/**
 * Close the database connection.
 */
export function closeDatabase(): void {
  if (db) {
    db.close();
    db = null;
  }
}
