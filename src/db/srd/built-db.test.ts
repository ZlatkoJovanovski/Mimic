/** @jest-environment node */
// Opens the built asset (run `npm run srd:build` first). Guards against shipping a broken database.
import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

import { SRD_DB_VERSION } from '@/data/srd-version';

const file = path.join(__dirname, '..', '..', '..', 'assets', 'db', 'srd.db');
const count = (db: Database.Database, table: string) =>
  (db.prepare(`select count(*) as n from ${table}`).get() as { n: number }).n;

describe('assets/db/srd.db', () => {
  const db = new Database(file, { readonly: true });
  afterAll(() => db.close());

  it('stays within the size budget', () => {
    expect(fs.statSync(file).size).toBeLessThan(24 * 1024 * 1024);
  });

  it('records its version and sources in srd_meta', () => {
    const meta = Object.fromEntries(
      (db.prepare('select key, value from srd_meta').all() as { key: string; value: string }[]).map(
        (r) => [r.key, r.value],
      ),
    );
    expect(meta.srd_version).toBe(String(SRD_DB_VERSION));
    expect(meta.source_commit).toHaveLength(40);
    expect(JSON.parse(meta.counts ?? '{}')).toMatchObject({ classes: 12, conditions: 15 });
  });

  it('contains the core content', () => {
    expect(count(db, 'classes')).toBe(12);
    expect(count(db, 'conditions')).toBe(15);
    expect(count(db, 'spells')).toBeGreaterThan(1000);
    expect(count(db, 'monsters')).toBeGreaterThan(2000);
    expect(count(db, 'class_levels')).toBe(290);
  });

  it('keeps SRD and Open5e rows distinguishable by source', () => {
    const sources = (
      db.prepare('select distinct source from spells').all() as { source: string }[]
    ).map((r) => r.source);
    expect(sources).toContain('srd-5.1');
    expect(sources.length).toBeGreaterThan(1);
    expect(count(db, "spells where \"index\" like '%:%' and source = 'srd-5.1'")).toBe(0);
  });

  it('supports full-text search with prefix queries', () => {
    const rows = db
      .prepare(
        "select name from srd_search where srd_search match 'fire*' and kind = 'spell' order by rank limit 20",
      )
      .all() as { name: string }[];
    expect(rows.map((r) => r.name)).toContain('Fireball');
  });

  it('answers the wizard level 5 slot query', () => {
    const row = db.prepare("select spell_slots from class_levels where id = 'wizard-5'").get() as {
      spell_slots: string;
    };
    expect(JSON.parse(row.spell_slots)).toEqual([4, 3, 2, 0, 0, 0, 0, 0, 0]);
  });
});
