/**
 * Automatic backups: when one is due, where files go, and which old ones to delete.
 * Pure logic with an injected clock and file store; the app wires in the real ones.
 */

export const AUTO_INTERVAL_MS = 24 * 60 * 60 * 1000;
export const AUTO_KEEP = 7;
export const PRE_MIGRATION_KEEP = 3;

export type BackupKind = 'auto' | 'pre-migration';

/** Where backup files live. Names only, no paths. */
export interface BackupStore {
  list(): string[];
  write(name: string, text: string): void;
  read(name: string): string;
  remove(name: string): void;
}

/** "2026-03-14T10-22-33-123Z": sorts in time order and is safe in file names. */
export const stampName = (ms: number): string => new Date(ms).toISOString().replace(/[:.]/g, '-');

export const autoFileName = (ms: number): string => `auto-${stampName(ms)}.json`;

export const preMigrationFileName = (ms: number, from: number, to: number): string =>
  `pre-migration-v${from}-to-v${to}-${stampName(ms)}.json`;

const NAME =
  /^(auto|pre-migration)-(?:v\d+-to-v\d+-)?(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z\.json$/;

export interface BackupFileInfo {
  name: string;
  kind: BackupKind;
  /** When it was made, in milliseconds since the epoch. */
  at: number;
}

/** What a file name says about a backup, or null for files that are not ours. */
export function describeBackupFile(name: string): BackupFileInfo | null {
  const m = NAME.exec(name);
  if (!m) return null;
  const at = Date.parse(`${m[2]}T${m[3]}:${m[4]}:${m[5]}.${m[6]}Z`);
  return Number.isNaN(at) ? null : { name, kind: m[1] as BackupKind, at };
}

/** The backups in a store, newest first. */
export function listBackups(store: BackupStore): BackupFileInfo[] {
  return store
    .list()
    .flatMap((n) => describeBackupFile(n) ?? [])
    .sort((a, b) => b.at - a.at || b.name.localeCompare(a.name));
}

/** Is an automatic backup due? Never done before, or at least `intervalMs` ago. */
export function isDue(lastAt: number | null, now: number, intervalMs = AUTO_INTERVAL_MS): boolean {
  if (lastAt === null) return true;
  // A clock that moved backwards (lastAt in the future) should not stop backups for good.
  if (lastAt > now) return true;
  return now - lastAt >= intervalMs;
}

/** The oldest files of a kind beyond the number to keep. */
export function filesToDelete(names: readonly string[], kind: BackupKind, keep: number): string[] {
  return names
    .flatMap((n) => {
      const d = describeBackupFile(n);
      return d && d.kind === kind ? [d] : [];
    })
    .sort((a, b) => b.at - a.at || b.name.localeCompare(a.name))
    .slice(Math.max(0, keep))
    .map((d) => d.name);
}

export interface BackupContent {
  text: string;
  /** Nothing worth saving yet (no characters, notes and so on). */
  empty: boolean;
}

export interface AutoBackupResult {
  ran: boolean;
  name?: string;
  deleted: string[];
  reason?: 'disabled' | 'not-due' | 'empty';
}

/** Make the daily backup if it is due and keep only the last `AUTO_KEEP`. */
export function runAutoBackup(deps: {
  now: number;
  enabled: boolean;
  lastAt: number | null;
  build: () => BackupContent;
  store: BackupStore;
}): AutoBackupResult {
  const { now, store } = deps;
  if (!deps.enabled) return { ran: false, deleted: [], reason: 'disabled' };
  if (!isDue(deps.lastAt, now)) return { ran: false, deleted: [], reason: 'not-due' };
  const content = deps.build();
  if (content.empty) return { ran: false, deleted: [], reason: 'empty' };

  const name = autoFileName(now);
  store.write(name, content.text);
  const deleted = filesToDelete(store.list(), 'auto', AUTO_KEEP);
  for (const old of deleted) store.remove(old);
  return { ran: true, name, deleted };
}

/** Save a copy of the data before database migrations run, keeping the last few. */
export function runPreMigrationBackup(deps: {
  now: number;
  from: number;
  to: number;
  build: () => BackupContent;
  store: BackupStore;
}): AutoBackupResult {
  const content = deps.build();
  if (content.empty) return { ran: false, deleted: [], reason: 'empty' };
  const name = preMigrationFileName(deps.now, deps.from, deps.to);
  deps.store.write(name, content.text);
  const deleted = filesToDelete(deps.store.list(), 'pre-migration', PRE_MIGRATION_KEEP);
  for (const old of deleted) deps.store.remove(old);
  return { ran: true, name, deleted };
}

/** How many migrations are waiting: none on a fresh install (no migration table yet). */
export function pendingMigrations(applied: number | null, total: number): number {
  return applied === null ? 0 : Math.max(0, total - applied);
}
