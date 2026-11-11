import { drizzle, type ExpoSQLiteDatabase } from 'drizzle-orm/expo-sqlite';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

import migrations from '../../../drizzle/user/migrations';
import * as schema from './schema';

export const USER_DB_NAME = 'mimic.db';

let raw: SQLiteDatabase | null = null;
let orm: ExpoSQLiteDatabase<typeof schema> | null = null;

export interface MigrationInfo {
  /** Migrations already applied, or null on a fresh install (no migration table yet). */
  applied: number | null;
  /** Migrations this version of the app ships. */
  total: number;
}

/** How many migrations are applied and how many exist. */
export function readMigrationInfo(sqlite: SQLiteDatabase): MigrationInfo {
  let applied: number | null = null;
  try {
    applied =
      sqlite.getFirstSync<{ n: number }>('SELECT count(*) AS n FROM __drizzle_migrations')?.n ?? 0;
  } catch {
    applied = null;
  }
  return { applied, total: migrations.journal.entries.length };
}

/**
 * Open the user database, enforce foreign keys and apply pending migrations. `beforeMigrate` runs
 * first, only when an existing database is about to be changed (used to save a copy of the data).
 */
export async function initUserDb(
  opts: {
    beforeMigrate?: (
      raw: SQLiteDatabase,
      info: { applied: number; total: number },
    ) => void | Promise<void>;
  } = {},
): Promise<void> {
  if (!raw) {
    raw = openDatabaseSync(USER_DB_NAME, { enableChangeListener: false });
    raw.execSync('PRAGMA journal_mode = WAL;');
    raw.execSync('PRAGMA foreign_keys = ON;');
    orm = drizzle(raw, { schema });
  }
  const info = readMigrationInfo(raw);
  if (opts.beforeMigrate && info.applied !== null && info.total > info.applied) {
    await opts.beforeMigrate(raw, { applied: info.applied, total: info.total });
  }
  await migrate(orm as ExpoSQLiteDatabase<typeof schema>, migrations);
}

export function getUserSqlite(): SQLiteDatabase {
  if (!raw) throw new Error('User database is not initialised');
  return raw;
}

export function getUserDb(): ExpoSQLiteDatabase<typeof schema> {
  if (!orm) throw new Error('User database is not initialised');
  return orm;
}
