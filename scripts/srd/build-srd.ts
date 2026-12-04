/**
 * Builds assets/db/srd.db from the vendored 5e-database and Open5e data.
 * Run: npm run srd:build
 *
 * Steps: apply drizzle/srd migrations -> load JSON -> normalise -> insert (one transaction) ->
 * build FTS5 index -> write srd_meta -> VACUUM -> self-check -> write asset.
 * Content is deterministic: same inputs give the same rows (no wall-clock values are stored).
 */
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { normalizeOpen5e, type Open5eDocument } from '../../src/data/open5e-normalize';
import { normalizeSrd, type RawSrd } from '../../src/data/srd-normalize';
import { toPassages } from '../../src/data/srd-normalize/passages';
import { SRD_DB_VERSION, SRD_SOURCES } from '../../src/data/srd-version';
import * as schema from '../../src/db/srd/schema';

const root = path.resolve(__dirname, '..', '..');
const outFile = path.join(root, 'assets', 'db', 'srd.db');
// Plan said 15 MB; raised to 20 MB for Open5e content and to 24 MB for the oracle passage index (SQLite compresses well inside the APK).
const MAX_BYTES = 24 * 1024 * 1024;
/** Documents replaced by a newer edition that is also vendored (kept in data/ for provenance only). */
const SUPERSEDED_DOCS = new Set(['tob']); // Tome of Beasts -> Tome of Beasts 1 (2023 Edition)

const readJson = (file: string): unknown[] =>
  JSON.parse(fs.readFileSync(file, 'utf8')) as unknown[];

function loadSrd(): RawSrd {
  const dir = path.join(root, 'data', '5e-database');
  const raw: RawSrd = {};
  for (const f of fs
    .readdirSync(dir)
    .filter((n) => n.startsWith('5e-SRD-') && n.endsWith('.json'))) {
    raw[f.replace('5e-SRD-', '').replace('.json', '')] = readJson(path.join(dir, f));
  }
  return raw;
}

function loadOpen5e(): Open5eDocument[] {
  const base = path.join(root, 'data', 'open5e');
  const docs: Open5eDocument[] = [];
  for (const publisher of fs
    .readdirSync(base, { withFileTypes: true })
    .filter((d) => d.isDirectory())) {
    const pdir = path.join(base, publisher.name);
    for (const doc of fs
      .readdirSync(pdir, { withFileTypes: true })
      .filter((d) => d.isDirectory())) {
      const ddir = path.join(pdir, doc.name);
      const files: Record<string, unknown[]> = {};
      for (const f of fs
        .readdirSync(ddir)
        .filter((n) => n.endsWith('.json') && n !== 'Document.json')) {
        files[f.replace('.json', '')] = readJson(path.join(ddir, f));
      }
      docs.push({ key: doc.name, files });
    }
  }
  return docs.filter((d) => !SUPERSEDED_DOCS.has(d.key)).sort((a, b) => a.key.localeCompare(b.key));
}

/** Insert in chunks to stay under SQLite's bound-variable limit. */
function insertAll<T extends { $inferInsert: object }>(
  db: ReturnType<typeof drizzle>,
  table: T & Parameters<ReturnType<typeof drizzle>['insert']>[0],
  rows: T['$inferInsert'][],
) {
  const cols = Object.keys(rows[0] ?? {}).length || 1;
  const chunk = Math.max(1, Math.floor(30000 / cols));
  for (let i = 0; i < rows.length; i += chunk) {
    db.insert(table)
      .values(rows.slice(i, i + chunk) as never)
      .run();
  }
}

function main() {
  const tmp = path.join(os.tmpdir(), `mimic-srd-${process.pid}.db`);
  fs.rmSync(tmp, { force: true });
  const sqlite = new Database(tmp);
  sqlite.pragma('journal_mode = WAL');

  // 1. migrations
  const migDir = path.join(root, 'drizzle', 'srd');
  for (const f of fs
    .readdirSync(migDir)
    .filter((n) => n.endsWith('.sql'))
    .sort()) {
    for (const stmt of fs
      .readFileSync(path.join(migDir, f), 'utf8')
      .split('--> statement-breakpoint')) {
      if (stmt.trim()) sqlite.exec(stmt);
    }
  }

  // 2-3. load + normalise
  const srd = normalizeSrd(loadSrd());
  const open5e = normalizeOpen5e(loadOpen5e());
  for (const w of srd.warnings) console.warn(`warning: ${w}`);

  const spells = [...srd.spells, ...open5e.spells];
  const monsters = [...srd.monsters, ...open5e.monsters];
  const magicItems = [...srd.magicItems, ...open5e.magicItems];
  const spellClasses = [...srd.spellClasses, ...open5e.spellClasses];
  const search = [...srd.search, ...open5e.search];

  const db = drizzle(sqlite);
  const counts: Record<string, number> = {
    classes: srd.classes.length,
    class_levels: srd.classLevels.length,
    spells: spells.length,
    monsters: monsters.length,
    magic_items: magicItems.length,
    equipment: srd.equipment.length,
    conditions: srd.conditions.length,
    rule_sections: srd.ruleSections.length,
    search_rows: search.length,
  };

  // 4. insert in one transaction
  sqlite.transaction(() => {
    const tables: [object, unknown[]][] = [
      [schema.abilityScores, srd.abilityScores],
      [schema.skills, srd.skills],
      [schema.conditions, srd.conditions],
      [schema.damageTypes, srd.damageTypes],
      [schema.magicSchools, srd.magicSchools],
      [schema.languages, srd.languages],
      [schema.proficiencies, srd.proficiencies],
      [schema.weaponProperties, srd.weaponProperties],
      [schema.alignments, srd.alignments],
      [schema.races, srd.races],
      [schema.subraces, srd.subraces],
      [schema.traits, srd.traits],
      [schema.classes, srd.classes],
      [schema.subclasses, srd.subclasses],
      [schema.classLevels, srd.classLevels],
      [schema.features, srd.features],
      [schema.backgrounds, srd.backgrounds],
      [schema.feats, srd.feats],
      [schema.spells, spells],
      [schema.spellClasses, spellClasses],
      [schema.equipmentCategories, srd.equipmentCategories],
      [schema.equipment, srd.equipment],
      [schema.magicItems, magicItems],
      [schema.monsters, monsters],
      [schema.ruleSections, srd.ruleSections],
    ];
    for (const [table, rows] of tables) {
      if (rows.length > 0) insertAll(db, table as never, rows as never[]);
    }

    // 5. full-text search (virtual tables cannot be created by drizzle-kit)
    sqlite.exec(
      `CREATE VIRTUAL TABLE srd_search USING fts5(kind UNINDEXED, ref UNINDEXED, name, body, tokenize='unicode61 remove_diacritics 2')`,
    );
    const ins = sqlite.prepare(
      'INSERT INTO srd_search (kind, ref, name, body) VALUES (?, ?, ?, ?)',
    );
    for (const s of search) ins.run(s.kind, s.ref, s.name, s.body);

    // 5b. passages for the rules oracle: entries cut into short quotable chunks, with stemming
    // (grappling and grappled find each other).
    sqlite.exec(
      `CREATE VIRTUAL TABLE srd_passages USING fts5(kind UNINDEXED, ref UNINDEXED, source UNINDEXED, part UNINDEXED, name, body, tokenize='porter unicode61 remove_diacritics 2')`,
    );
    const insPassage = sqlite.prepare(
      'INSERT INTO srd_passages (kind, ref, source, part, name, body) VALUES (?, ?, ?, ?, ?, ?)',
    );
    const passages = toPassages(search);
    for (const p of passages) insPassage.run(p.kind, p.ref, p.source, p.part, p.name, p.body);
    counts.passages = passages.length;

    // 6. metadata (no wall-clock values, so the build is reproducible)
    const meta = sqlite.prepare('INSERT INTO srd_meta (key, value) VALUES (?, ?)');
    meta.run('srd_version', String(SRD_DB_VERSION));
    meta.run('source_commit', SRD_SOURCES.srd.commit);
    meta.run('open5e_commit', SRD_SOURCES.open5e.commit);
    meta.run('counts', JSON.stringify(counts));
  })();

  // 7. compact
  sqlite.pragma('wal_checkpoint(TRUNCATE)');
  sqlite.pragma('journal_mode = DELETE');
  sqlite.exec('VACUUM');

  // 9. self-checks
  const fail = (msg: string): never => {
    sqlite.close();
    fs.rmSync(tmp, { force: true });
    console.error(`srd:build FAILED: ${msg}`);
    process.exit(1);
  };
  const count = (table: string) =>
    (sqlite.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }).n;
  if (count('classes') !== 12) fail(`classes = ${count('classes')}, expected 12`);
  if (count('conditions') !== 15) fail(`conditions = ${count('conditions')}, expected 15`);
  if (count('spells') <= 300) fail(`spells = ${count('spells')}, expected > 300`);
  if (count('monsters') <= 300) fail(`monsters = ${count('monsters')}, expected > 300`);
  const hit = sqlite
    .prepare(`SELECT ref FROM srd_search WHERE srd_search MATCH 'fire*' AND kind = 'spell'`)
    .all() as { ref: string }[];
  if (!hit.some((h) => h.ref === 'fireball')) fail(`FTS5 MATCH 'fire*' did not return fireball`);
  const grapple = sqlite
    .prepare(
      `SELECT ref FROM srd_passages WHERE srd_passages MATCH 'grappling' AND kind = 'condition'`,
    )
    .all() as { ref: string }[];
  if (!grapple.some((h) => h.ref === 'grappled'))
    fail('passage search for grappling did not find grappled');

  sqlite.close();

  // 8. write asset
  const size = fs.statSync(tmp).size;
  if (size > MAX_BYTES && !process.env.SRD_SKIP_SIZE_CHECK) {
    fs.rmSync(tmp, { force: true });
    console.error(`srd:build FAILED: ${(size / 1048576).toFixed(1)} MB exceeds the 24 MB limit`);
    process.exit(1);
  }
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.copyFileSync(tmp, outFile);
  fs.rmSync(tmp, { force: true });
  console.log(
    `srd:build OK -> ${path.relative(root, outFile)} (${(size / 1048576).toFixed(2)} MB)`,
  );
  console.log(JSON.stringify(counts));
}

main();
