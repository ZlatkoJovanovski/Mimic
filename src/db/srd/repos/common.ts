import { sql, type SQL } from 'drizzle-orm';
import type { BaseSQLiteDatabase, SQLiteColumn } from 'drizzle-orm/sqlite-core';

import type * as schema from '../schema';

/** Works with both the on-device (expo-sqlite) and the test (better-sqlite3) Drizzle clients. */
export type SrdDb = BaseSQLiteDatabase<'sync', unknown, typeof schema>;

export interface Page {
  limit?: number;
  offset?: number;
}

/** Case-insensitive "contains" match on a column; `%` and `_` in the query are literal. */
export function nameContains(column: SQLiteColumn, query: string): SQL {
  const pattern = `%${query.trim().replace(/[\\%_]/g, '\\$&')}%`;
  return sql`${column} LIKE ${pattern} ESCAPE '\\'`;
}

/** Strip the `srd:` prefix of a ContentRef (rows may store either form). */
export const toIndex = (ref: string): string => (ref.startsWith('srd:') ? ref.slice(4) : ref);

/** Return rows in the same order as the requested indexes, skipping unknown ones. */
export function inRequestedOrder<T extends { index: string }>(rows: T[], indexes: string[]): T[] {
  const byIndex = new Map(rows.map((r) => [r.index, r]));
  return indexes.map((i) => byIndex.get(i)).filter((r): r is T => r !== undefined);
}
