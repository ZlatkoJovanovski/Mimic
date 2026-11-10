import { getSrdSqlite } from './srd/client';
import { getUserSqlite } from './user/client';

export interface DbDiagnostics {
  sqliteVersion: string;
  fts5: boolean;
  srdVersion: number | null;
  spells: number;
  monsters: number;
  characters: number;
}

/** Facts about the on-device databases, shown in dev builds and logged at startup. */
export function readDiagnostics(): DbDiagnostics {
  const srd = getSrdSqlite();
  const user = getUserSqlite();
  const one = <T>(db: typeof srd, sql: string) => db.getFirstSync<T>(sql);
  return {
    sqliteVersion: one<{ v: string }>(srd, 'SELECT sqlite_version() AS v')?.v ?? '?',
    fts5: one<{ v: number }>(srd, "SELECT sqlite_compileoption_used('ENABLE_FTS5') AS v")?.v === 1,
    srdVersion: Number(
      one<{ value: string }>(srd, "SELECT value FROM srd_meta WHERE key = 'srd_version'")?.value ??
        NaN,
    ),
    spells: one<{ n: number }>(srd, 'SELECT count(*) AS n FROM spells')?.n ?? 0,
    monsters: one<{ n: number }>(srd, 'SELECT count(*) AS n FROM monsters')?.n ?? 0,
    characters: one<{ n: number }>(user, 'SELECT count(*) AS n FROM characters')?.n ?? 0,
  };
}

export function describeDiagnostics(d: DbDiagnostics): string {
  return `SQLite ${d.sqliteVersion} · FTS5 ${d.fts5 ? 'yes' : 'NO'} · SRD v${d.srdVersion} · ${d.spells} spells · ${d.monsters} monsters · ${d.characters} characters`;
}
