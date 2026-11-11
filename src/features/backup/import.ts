import { and, eq, getTableColumns, sql } from 'drizzle-orm';

import type { UserDb } from '@/db/user/repos/common';

import { BackupError, validateRows, type BackupFile, type BackupRow } from './format';
import { BACKUP_TABLES } from './tables';
import { upgradeBackup } from './upgrade';

export type ImportMode = 'merge' | 'replace';

export interface TableSummary {
  inserted: number;
  updated: number;
  unchanged: number;
}

export interface ImportSummary extends TableSummary {
  byTable: Record<string, TableSummary>;
}

/** Read and check the text of a backup file. Throws a BackupError with a message for the user. */
export function parseBackup(text: string): BackupFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError('not-backup', 'This file is not a Mimic backup (it cannot be read).');
  }
  const file = upgradeBackup(raw);
  validateRows(file);
  return file;
}

/**
 * Restore a backup in one transaction, so a failure changes nothing.
 * - replace: delete everything first, then load the file (full backups only).
 * - merge: add what is missing; where both have the same row, the one changed last wins.
 *   Rows deleted for good on one side come back from the other, since a backup cannot tell
 *   "deleted" from "never had"; items removed with the Delete buttons are marked deleted and stay deleted.
 */
export function importBackup(db: UserDb, file: BackupFile, mode: ImportMode): ImportSummary {
  if (mode === 'replace' && file.scope !== 'full') {
    throw new BackupError(
      'invalid',
      'A character export cannot replace everything. Choose Merge instead.',
    );
  }
  const total: TableSummary = { inserted: 0, updated: 0, unchanged: 0 };
  const byTable: Record<string, TableSummary> = {};

  try {
    db.transaction((tx) => {
      // Rows can refer to each other in any order (an item inside a bag); check at the end instead.
      tx.run(sql`PRAGMA defer_foreign_keys = ON`);

      if (mode === 'replace') {
        for (const def of [...BACKUP_TABLES].reverse()) tx.delete(def.table).run();
      }

      for (const def of BACKUP_TABLES) {
        const columns = getTableColumns(def.table);
        const summary: TableSummary = { inserted: 0, updated: 0, unchanged: 0 };
        byTable[def.name] = summary;

        for (const raw of file.tables[def.name] ?? []) {
          const row: BackupRow = {};
          for (const prop of Object.keys(columns))
            if (raw[prop] !== undefined) row[prop] = raw[prop];

          const match = and(...def.keys.map((k) => eq(columns[k]!, row[k] as never)));
          const existing =
            mode === 'merge'
              ? (tx.select().from(def.table).where(match).get() as BackupRow | undefined)
              : undefined;

          if (!existing) {
            tx.insert(def.table)
              .values(row as never)
              .run();
            summary.inserted++;
          } else if (Number(row.updatedAt ?? 0) > Number(existing.updatedAt ?? 0)) {
            const { id: _keepId, ...changes } = row;
            tx.update(def.table)
              .set(changes as never)
              .where(match)
              .run();
            summary.updated++;
          } else {
            summary.unchanged++;
          }
        }
        total.inserted += summary.inserted;
        total.updated += summary.updated;
        total.unchanged += summary.unchanged;
      }
    });
  } catch (e) {
    if (e instanceof BackupError) throw e;
    const detail = e instanceof Error ? ` (${e.message})` : '';
    throw new BackupError(
      'import-failed',
      `The backup could not be restored, so nothing was changed.${detail}`,
    );
  }
  return { ...total, byTable };
}
