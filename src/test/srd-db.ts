/** Test helper: the built SRD asset opened read-only through the same Drizzle schema. */
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import path from 'path';

import type { SrdDb } from '@/db/srd/repos/common';
import * as schema from '@/db/srd/schema';

const file = path.join(__dirname, '..', '..', 'assets', 'db', 'srd.db');

/** Requires `npm run srd:build` to have produced assets/db/srd.db (it is committed). */
export function createTestSrdDb(): { db: SrdDb; close: () => void } {
  const sqlite = new Database(file, { readonly: true, fileMustExist: true });
  return { db: drizzle(sqlite, { schema }) as unknown as SrdDb, close: () => sqlite.close() };
}
