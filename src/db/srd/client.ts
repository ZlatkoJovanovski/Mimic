import { drizzle, type ExpoSQLiteDatabase } from 'drizzle-orm/expo-sqlite';
import { importDatabaseFromAssetAsync, openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

import { SRD_DB_VERSION } from '@/data/srd-version';

import * as schema from './schema';
import { needsSrdImport } from './version';

export const SRD_DB_NAME = 'srd.db';

let raw: SQLiteDatabase | null = null;
let orm: ExpoSQLiteDatabase<typeof schema> | null = null;

function readVersion(): number | null {
  try {
    const db = openDatabaseSync(SRD_DB_NAME);
    try {
      const row = db.getFirstSync<{ value: string }>(
        "SELECT value FROM srd_meta WHERE key = 'srd_version'",
      );
      return row ? Number(row.value) : null;
    } finally {
      db.closeSync();
    }
  } catch {
    return null; // missing table or file: treat as "not imported yet"
  }
}

/**
 * Make sure the bundled SRD database is on the device (importing or upgrading it if needed),
 * then open it read-only for the app. Safe to call again after a failure.
 */
export async function initSrd(): Promise<void> {
  if (raw) {
    raw.closeSync();
    raw = null;
    orm = null;
  }
  const version = readVersion();
  if (needsSrdImport({ version }, SRD_DB_VERSION)) {
    await importDatabaseFromAssetAsync(SRD_DB_NAME, {
      assetId: require('../../../assets/db/srd.db') as number,
      forceOverwrite: true,
    });
  }
  raw = openDatabaseSync(SRD_DB_NAME);
  orm = drizzle(raw, { schema });
}

export function getSrdSqlite(): SQLiteDatabase {
  if (!raw) throw new Error('SRD database is not initialised');
  return raw;
}

export function getSrdDb(): ExpoSQLiteDatabase<typeof schema> {
  if (!orm) throw new Error('SRD database is not initialised');
  return orm;
}
