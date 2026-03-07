import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const MIGRATION = readFileSync(join(__dirname, '../migrations/001_initial.sql'), 'utf8');

// App data directory under the user's home folder
const APP_DIR = join(homedir(), '.photo-albums');
const DB_PATH = join(APP_DIR, 'db.sqlite');

/** Returns the production SQLite database, creating it if absent. */
export function getDb() {
  mkdirSync(APP_DIR, { recursive: true });
  mkdirSync(join(APP_DIR, 'photos'), { recursive: true });
  mkdirSync(join(APP_DIR, 'thumbs'), { recursive: true });

  const db = new DatabaseSync(DB_PATH);
  applyMigration(db);
  return db;
}

/** Returns a fresh in-memory SQLite database for tests. */
export function getTestDb() {
  const db = new DatabaseSync(':memory:');
  applyMigration(db);
  return db;
}

/** Returns the app data directory path. */
export function getAppDir() {
  return APP_DIR;
}

/** Run a function inside a SQLite transaction. */
export function withTransaction(db, fn) {
  db.exec('BEGIN');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

function applyMigration(db) {
  // Split on semicolons and run each non-empty statement
  const statements = MIGRATION.split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  for (const stmt of statements) {
    db.exec(stmt + ';');
  }
}
