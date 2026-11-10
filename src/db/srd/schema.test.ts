/** @jest-environment node */
import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

const dir = path.join(__dirname, '..', '..', '..', 'drizzle', 'srd');

function migrate(): Database.Database {
  const db = new Database(':memory:');
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  for (const f of files) {
    for (const stmt of fs
      .readFileSync(path.join(dir, f), 'utf8')
      .split('--> statement-breakpoint')) {
      if (stmt.trim()) db.exec(stmt);
    }
  }
  return db;
}

describe('srd schema migration', () => {
  const db = migrate();
  const tables = (
    db.prepare("select name from sqlite_master where type = 'table'").all() as { name: string }[]
  ).map((r) => r.name);
  const indexes = (
    db.prepare("select name from sqlite_master where type = 'index'").all() as { name: string }[]
  ).map((r) => r.name);

  it.each([
    'srd_meta',
    'ability_scores',
    'skills',
    'conditions',
    'damage_types',
    'magic_schools',
    'languages',
    'proficiencies',
    'weapon_properties',
    'alignments',
    'races',
    'subraces',
    'traits',
    'classes',
    'subclasses',
    'class_levels',
    'features',
    'backgrounds',
    'feats',
    'spells',
    'spell_classes',
    'equipment_categories',
    'equipment',
    'magic_items',
    'monsters',
    'rule_sections',
  ])('creates table %s', (name) => {
    expect(tables).toContain(name);
  });

  it.each([
    'class_levels_class_level_idx',
    'spells_level_idx',
    'spell_classes_class_idx',
    'monsters_cr_idx',
    'equipment_category_idx',
  ])('creates index %s', (name) => {
    expect(indexes).toContain(name);
  });

  it('gives content tables a source column defaulting to srd-5.1', () => {
    db.prepare(
      "insert into conditions (\"index\", name, data, \"desc\") values ('blinded','Blinded','{}','x')",
    ).run();
    const row = db.prepare('select source from conditions where "index" = \'blinded\'').get() as {
      source: string;
    };
    expect(row.source).toBe('srd-5.1');
  });
});
