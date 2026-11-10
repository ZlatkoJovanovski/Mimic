/** Test helpers for node-environment database tests (better-sqlite3). */
import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import fs from 'fs';
import path from 'path';

import * as userSchema from '@/db/user/schema';

const root = path.join(__dirname, '..', '..');

/** Apply every .sql migration in a drizzle output folder, in filename order. */
export function applyMigrations(sqlite: Database.Database, folder: string): void {
  const dir = path.join(root, 'drizzle', folder);
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  for (const f of files) {
    for (const stmt of fs
      .readFileSync(path.join(dir, f), 'utf8')
      .split('--> statement-breakpoint')) {
      if (stmt.trim()) sqlite.exec(stmt);
    }
  }
}

export interface TestUserDb {
  sqlite: Database.Database;
  db: BetterSQLite3Database<typeof userSchema>;
}

/** Fresh in-memory user database with all migrations applied and foreign keys enforced. */
export function createTestUserDb(): TestUserDb {
  const sqlite = new Database(':memory:');
  sqlite.pragma('foreign_keys = ON');
  applyMigrations(sqlite, 'user');
  return { sqlite, db: drizzle(sqlite, { schema: userSchema }) };
}
