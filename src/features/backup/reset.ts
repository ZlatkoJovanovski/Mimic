import { sql } from 'drizzle-orm';

import type { UserDb } from '@/db/user/repos/common';
import { rollHistory } from '@/db/user/schema';

import { describeBackupFile, type BackupStore } from './auto';
import { BACKUP_TABLES } from './tables';

/**
 * Delete everything the user made: characters and all that belongs to them, notes, homebrew,
 * encounters, history. One transaction, so it either all goes or nothing does. The search indexes
 * follow through their triggers.
 */
export function resetUserData(db: UserDb): void {
  db.transaction((tx) => {
    tx.run(sql`PRAGMA defer_foreign_keys = ON`);
    tx.delete(rollHistory).run();
    for (const def of [...BACKUP_TABLES].reverse()) tx.delete(def.table).run();
  });
}

/** Remove the app's own backup copies (daily and before-update). Other files are left alone. */
export function wipeStoredBackups(store: BackupStore): number {
  const names = store.list().filter((n) => describeBackupFile(n) !== null);
  for (const n of names) store.remove(n);
  return names.length;
}
