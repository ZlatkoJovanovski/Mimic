import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';

import type * as schema from '../schema';

/** Works with the on-device (expo-sqlite) and the test (better-sqlite3) Drizzle clients. */
export type UserDb = BaseSQLiteDatabase<'sync', unknown, typeof schema>;

type Clock = () => number;
let clock: Clock = () => Date.now();

/** Epoch milliseconds. Injectable so tests can control `created_at` / `updated_at`. */
export const now = (): number => clock();
export function setClock(next?: Clock): void {
  clock = next ?? (() => Date.now());
}

/** Add `updatedAt` to a set of changes. Every repository write goes through this. */
export function touch<T extends object>(values: T): T & { updatedAt: number } {
  return { ...values, updatedAt: now() };
}

/** `createdAt` and `updatedAt` for a new row. */
export function stamp(): { createdAt: number; updatedAt: number } {
  const t = now();
  return { createdAt: t, updatedAt: t };
}
