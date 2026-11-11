import { getTableColumns } from 'drizzle-orm';
import { z } from 'zod';

import { BACKUP_TABLES } from './tables';

export const BACKUP_APP = 'mimic';
/** Bumped when the file layout changes in a way older code cannot read. */
export const BACKUP_FORMAT_VERSION = 1;

export type BackupRow = Record<string, unknown>;

export interface BackupFile {
  app: typeof BACKUP_APP;
  formatVersion: number;
  /** Milliseconds since the epoch. */
  exportedAt: number;
  /** A full backup can replace everything; a character export can only be merged in. */
  scope: 'full' | 'characters';
  tables: Record<string, BackupRow[]>;
}

export type BackupErrorCode = 'not-backup' | 'newer-version' | 'invalid' | 'import-failed';

/** An error with a message that can be shown to the user as it is. */
export class BackupError extends Error {
  constructor(
    readonly code: BackupErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'BackupError';
  }
}

export const envelopeSchema = z.object({
  app: z.literal(BACKUP_APP),
  formatVersion: z.number().int().min(1),
  exportedAt: z.number(),
  scope: z.enum(['full', 'characters']).default('full'),
  tables: z.record(z.string(), z.array(z.record(z.string(), z.unknown()))),
});

/**
 * Check every row of every table against the database columns before anything is written:
 * required columns must be present, types must fit, and text enums must hold a known value.
 * Unknown tables and columns (from a newer build) are ignored.
 */
export function validateRows(file: BackupFile): void {
  for (const def of BACKUP_TABLES) {
    const rows = file.tables[def.name] ?? [];
    const columns = getTableColumns(def.table);
    rows.forEach((row, i) => {
      const where = `${def.name}, row ${i + 1}`;
      for (const [prop, col] of Object.entries(columns)) {
        const v = row[prop];
        if (v === undefined || v === null) {
          if (col.notNull && !col.hasDefault) {
            throw new BackupError('invalid', `The backup is damaged: ${where} has no "${prop}".`);
          }
          continue;
        }
        const bad = (what: string) =>
          new BackupError('invalid', `The backup is damaged: ${where}, "${prop}" ${what}.`);
        if (col.dataType === 'string') {
          if (typeof v !== 'string') throw bad('should be text');
          const allowed = col.enumValues as readonly string[] | undefined;
          if (allowed && allowed.length > 0 && !allowed.includes(v)) {
            throw bad(`has an unknown value "${v}"`);
          }
        } else if (col.dataType === 'number') {
          if (typeof v !== 'number' || !Number.isFinite(v)) throw bad('should be a number');
        }
        // JSON columns accept any JSON value.
      }
    });
  }
}

export const countRows = (file: BackupFile): number =>
  Object.values(file.tables).reduce((n, rows) => n + rows.length, 0);
