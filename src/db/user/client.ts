import { drizzle, type ExpoSQLiteDatabase } from 'drizzle-orm/expo-sqlite';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

import migrations from '../../../drizzle/user/migrations';
import * as schema from './schema';

export const USER_DB_NAME = 'mimic.db';

let raw: SQLiteDatabase | null = null;
let orm: ExpoSQLiteDatabase<typeof schema> | null = null;

/** Open the user database, enforce foreign keys and apply pending migrations. */
export async function initUserDb(): Promise<void> {
  if (!raw) {
    raw = openDatabaseSync(USER_DB_NAME, { enableChangeListener: false });
    raw.execSync('PRAGMA journal_mode = WAL;');
    raw.execSync('PRAGMA foreign_keys = ON;');
    orm = drizzle(raw, { schema });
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
