/**
 * npm run perf
 * Measures search, library queries and sheet loading against the real bundled rules library and a
 * sample user database with 20 characters, and prints Markdown tables. These are computer numbers
 * (a phone is several times slower); the developer "Performance" screen runs the same on the phone.
 */
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import fs from 'fs';
import path from 'path';

import * as srdSchema from '../src/db/srd/schema';
import type { SrdDb } from '../src/db/srd/repos/common';
import { createCharacter } from '../src/db/user/repos/characters';
import { addItem } from '../src/db/user/repos/inventory';
import { addSpell } from '../src/db/user/repos/spells';
import { createNote } from '../src/db/user/repos/notes';
import { buildBackup, serializeBackup } from '../src/features/backup/export';
import { importBackup, parseBackup } from '../src/features/backup/import';
import {
  bench,
  runSrdBenchmarks,
  runUserBenchmarks,
  toMarkdown,
} from '../src/features/perf/benchmark';
import { createTestUserDb } from '../src/test/db';

const srdFile = path.join(__dirname, '..', 'assets', 'db', 'srd.db');
const sqlite = new Database(srdFile, { readonly: true, fileMustExist: true });
const srd = drizzle(sqlite, { schema: srdSchema }) as unknown as SrdDb;

const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(2)} MB`;

console.log('## Rules library queries\n');
console.log(toMarkdown(runSrdBenchmarks(srd)));

// A realistic user database: 20 characters with gear, spells and notes.
const user = createTestUserDb();
const CLASSES = ['fighter', 'wizard', 'cleric', 'rogue', 'paladin', 'sorcerer', 'ranger', 'bard'];
for (let i = 0; i < 20; i++) {
  const cls = CLASSES[i % CLASSES.length]!;
  const id = createCharacter(user.db, {
    name: `Hero ${i + 1}`,
    raceRef: 'srd:human',
    classes: [{ classRef: `srd:${cls}`, level: 1 + (i % 10) }],
    abilities: { str: 12, dex: 14, con: 13, int: 12, wis: 12, cha: 12 },
  } as never);
  for (const item of ['dagger', 'chain-mail', 'shield', 'backpack', 'rope-hempen-50-feet']) {
    addItem(user.db, id, { itemRef: `srd:${item}` });
  }
  for (const spell of ['fire-bolt', 'shield', 'magic-missile', 'cure-wounds']) {
    addSpell(user.db, id, { spellRef: `srd:${spell}`, classRef: `srd:${cls}` });
  }
  for (let n = 0; n < 5; n++)
    createNote(user.db, { characterId: id, title: `Note ${n}`, body: 'Lorem ipsum '.repeat(40) });
}

console.log('\n## Character screens (20 characters)\n');
console.log(toMarkdown(runUserBenchmarks(user.db, srd)));

console.log('\n## Backup (20 characters, 100 notes)\n');
const file = buildBackup(user.db);
const text = serializeBackup(file);
console.log(
  toMarkdown([
    bench('export to JSON', 20, () => serializeBackup(buildBackup(user.db))),
    bench('parse and check the file', 20, () => parseBackup(text)),
    bench(
      'restore (replace)',
      10,
      () => importBackup(createTestUserDb().db, parseBackup(text), 'replace'),
      1,
    ),
  ]),
);
console.log(`\nBackup file size: ${(text.length / 1024).toFixed(0)} KB`);

console.log('\n## Database sizes\n');
const stat = (sql: string) => sqlite.prepare(sql).all() as Record<string, number>[];
console.log(`- Rules library file: ${mb(fs.statSync(srdFile).size)}`);
const pages = stat('PRAGMA page_count')[0]!.page_count! * stat('PRAGMA page_size')[0]!.page_size!;
console.log(`- Rules library pages: ${mb(pages)}`);
try {
  const rows = sqlite
    .prepare(
      'SELECT name, SUM(pgsize) AS bytes FROM dbstat GROUP BY name ORDER BY bytes DESC LIMIT 8',
    )
    .all() as { name: string; bytes: number }[];
  for (const r of rows) console.log(`  - ${r.name}: ${mb(r.bytes)}`);
} catch {
  console.log('  (per-table sizes are not available in this SQLite build)');
}
const counts = (t: string) =>
  (sqlite.prepare(`SELECT count(*) AS n FROM ${t}`).get() as { n: number }).n;
console.log(
  `- Rows: ${counts('spells')} spells, ${counts('monsters')} monsters, ${counts('equipment')} equipment, ${counts('magic_items')} magic items`,
);
const mem = user.sqlite.serialize();
console.log(
  `- Sample user database (20 characters, 100 notes): ${(mem.length / 1024).toFixed(0)} KB`,
);
sqlite.close();
user.sqlite.close();
