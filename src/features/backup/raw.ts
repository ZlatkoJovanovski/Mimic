import { getTableColumns } from 'drizzle-orm';

import { BACKUP_APP, BACKUP_FORMAT_VERSION, type BackupFile, type BackupRow } from './format';
import { BACKUP_TABLES } from './tables';

/**
 * Build a full backup straight from SQL rows (`SELECT * FROM <table>`), keyed by column name.
 * Used before a database migration, when the old tables may not match the current table
 * definitions, so the normal query code cannot be used. Missing tables and columns are skipped;
 * the result restores like any other backup.
 */
export function buildBackupFromSql(
  selectAll: (table: string) => Record<string, unknown>[] | null,
  now: number = Date.now(),
): BackupFile {
  const tables: Record<string, BackupRow[]> = {};
  for (const def of BACKUP_TABLES) {
    const columns = Object.entries(getTableColumns(def.table));
    tables[def.name] = (selectAll(def.name) ?? []).map((raw) => {
      const row: BackupRow = {};
      for (const [prop, col] of columns) {
        let v = raw[col.name];
        if (v === undefined) continue;
        if (col.dataType === 'json' && typeof v === 'string') {
          try {
            v = JSON.parse(v);
          } catch {
            // keep the text as it is
          }
        }
        row[prop] = v;
      }
      return row;
    });
  }
  return {
    app: BACKUP_APP,
    formatVersion: BACKUP_FORMAT_VERSION,
    exportedAt: now,
    scope: 'full',
    tables,
  };
}
