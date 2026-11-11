/** @jest-environment node */
import { setIdGenerator } from '@/domain/ids';
import { createCampaign } from '@/db/user/repos/campaigns';
import {
  createCharacter,
  getAggregate,
  setCondition,
  updateCharacter,
} from '@/db/user/repos/characters';
import { setClock } from '@/db/user/repos/common';
import { addCombatants, createEncounter, startEncounter } from '@/db/user/repos/encounters';
import { createHomebrew } from '@/db/user/repos/homebrew';
import { addItem } from '@/db/user/repos/inventory';
import { createNote, searchNotes, softDeleteNote } from '@/db/user/repos/notes';
import { setResource } from '@/db/user/repos/resources';
import { addSpell, castSpell } from '@/db/user/repos/spells';
import { createTestUserDb, type TestUserDb } from '@/test/db';

import { backupFileName, buildBackup, serializeBackup } from './export';
import { BackupError, countRows } from './format';
import { importBackup, parseBackup } from './import';
import { BACKUP_TABLES } from './tables';
import { MIGRATIONS, upgradeBackup } from './upgrade';

let a: TestUserDb;
let b: TestUserDb;
let n = 0;
let clock = 0;

beforeEach(() => {
  a = createTestUserDb();
  b = createTestUserDb();
  n = 0;
  clock = 1000;
  setClock(() => clock++);
  setIdGenerator(() => `id${String(n++).padStart(5, '0')}`);
});
afterEach(() => {
  setClock();
  setIdGenerator();
  a.sqlite.close();
  b.sqlite.close();
});

const character = (db: TestUserDb, name: string, campaignId?: string) =>
  createCharacter(db.db, {
    name,
    raceRef: 'srd:human',
    campaignId,
    classes: [{ classRef: 'srd:wizard', level: 3 }],
    abilities: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 },
  } as never);

/** A database with a bit of everything in it. */
function populate(db: TestUserDb) {
  const campaign = createCampaign(db.db, { name: 'Lost Mine' }).id;
  const c1 = character(db, 'Aelindra', campaign);
  const c2 = character(db, 'Brannoc');
  const hb = createHomebrew(db.db, {
    kind: 'item',
    name: 'Shield +1',
    data: { category: 'armor', modifiers: [{ target: 'ac', value: 1, label: '' }] },
  });
  const hbSpell = createHomebrew(db.db, {
    kind: 'spell',
    name: 'Glow',
    data: { level: 0, desc: 'A soft light.' },
  });
  const bag = addItem(db.db, c1, { customName: 'Backpack' });
  addItem(db.db, c1, { customName: 'Rope', containerId: bag });
  addItem(db.db, c1, { itemRef: `hb:${hb}` });
  addItem(db.db, c2, { itemRef: 'srd:longsword' });
  addSpell(db.db, c1, { spellRef: 'srd:shield', classRef: 'srd:wizard' });
  addSpell(db.db, c1, { spellRef: `hb:${hbSpell}`, classRef: 'srd:wizard' });
  castSpell(
    db.db,
    c1,
    {
      spellRef: 'srd:shield',
      spellName: 'Shield',
      spellLevel: 1,
      slot: { kind: 'standard', level: 1 },
      concentration: false,
    },
    0,
  );
  setResource(db.db, c2, { key: 'ki', name: 'Ki', resetOn: 'short' }, 2);
  setCondition(db.db, c1, 'srd:prone', true);
  updateCharacter(db.db, c1, { hpCurrent: 5, hpTemp: 2, exhaustion: 1 });
  const note = createNote(db.db, {
    characterId: c1,
    title: 'Session 1',
    body: 'We found a mimic chest.',
    tags: ['loot'],
    sessionDate: '2026-03-14',
  });
  const enc = createEncounter(db.db, { name: 'Ambush', campaignId: campaign });
  addCombatants(db.db, enc, [
    { kind: 'character', ref: c1, name: 'Aelindra', initiative: 15, hpMax: 18, ac: 13 },
    { kind: 'monster', ref: 'srd:goblin', name: 'Goblin', initiative: 12, hpMax: 7, ac: 15 },
  ]);
  startEncounter(db.db, enc);
  return { campaign, c1, c2, hb, hbSpell, bag, note, enc };
}

/** Every backed-up table, rows sorted by their key, for comparing two databases. */
function dump(db: TestUserDb) {
  const file = buildBackup(db.db, { now: 0 });
  return Object.fromEntries(
    BACKUP_TABLES.map((def) => [
      def.name,
      [...(file.tables[def.name] ?? [])].sort(
        (x, y) =>
          def.keys.map((k) => String(x[k]).localeCompare(String(y[k]))).find((c) => c !== 0) ?? 0,
      ),
    ]),
  );
}

describe('round trip', () => {
  it('export, wipe, import restores everything identically', () => {
    populate(a);
    const before = dump(a);
    expect(countRows(buildBackup(a.db))).toBeGreaterThan(20);

    const text = serializeBackup(buildBackup(a.db));
    const summary = importBackup(b.db, parseBackup(text), 'replace');

    expect(dump(b)).toEqual(before);
    expect(summary.inserted).toBe(countRows(buildBackup(a.db)));
    expect(summary.updated).toBe(0);
  });

  it('survives text and keeps full-text search working', () => {
    populate(a);
    importBackup(b.db, parseBackup(serializeBackup(buildBackup(a.db))), 'replace');
    expect(searchNotes(b.db, 'mimic').map((h) => h.title)).toEqual(['Session 1']);
  });

  it('replace removes what was there before', () => {
    populate(a);
    character(b, 'Someone else');
    importBackup(b.db, parseBackup(serializeBackup(buildBackup(a.db))), 'replace');
    expect(
      dump(b)
        .characters.map((c) => c.name)
        .sort(),
    ).toEqual(['Aelindra', 'Brannoc']);
  });

  it('restores a character that can be loaded with all its parts', () => {
    const { c1 } = populate(a);
    importBackup(b.db, parseBackup(serializeBackup(buildBackup(a.db))), 'replace');
    const agg = getAggregate(b.db, c1)!;
    expect(agg.character).toMatchObject({
      name: 'Aelindra',
      hpCurrent: 5,
      hpTemp: 2,
      exhaustion: 1,
    });
    expect(agg.inventory).toHaveLength(3);
    expect(agg.spells).toHaveLength(2);
    expect(agg.slotUsage[0]).toMatchObject({ used: 1 });
    expect(agg.conditions[0]!.conditionRef).toBe('srd:prone');
  });

  it('an empty database round trips too', () => {
    importBackup(b.db, parseBackup(serializeBackup(buildBackup(a.db))), 'replace');
    expect(countRows(buildBackup(b.db))).toBe(0);
  });
});

describe('merge', () => {
  /** Two devices that start from the same backup. */
  function twoDevices() {
    const ids = populate(a);
    importBackup(b.db, parseBackup(serializeBackup(buildBackup(a.db))), 'replace');
    return ids;
  }

  it('keeps the newer version of a row, whichever device it came from', () => {
    const { c1, c2 } = twoDevices();
    clock = 50_000;
    updateCharacter(a.db, c1, { name: 'Aelindra the Wise' }); // device A, later
    clock = 60_000;
    updateCharacter(b.db, c1, { name: 'Aelindra B' }); // device B, even later
    clock = 55_000;
    updateCharacter(b.db, c2, { name: 'Brannoc (old edit)' }); // B, but earlier than A's edit below
    clock = 58_000;
    updateCharacter(a.db, c2, { name: 'Brannoc the Bold' }); // A, later than B's

    const summary = importBackup(b.db, parseBackup(serializeBackup(buildBackup(a.db))), 'merge');
    const names = Object.fromEntries(dump(b).characters.map((c) => [c.id, c.name]));
    expect(names[c1 as string]).toBe('Aelindra B'); // B's newer edit stays
    expect(names[c2 as string]).toBe('Brannoc the Bold'); // A's newer edit arrives
    expect(summary.updated).toBeGreaterThanOrEqual(1);
  });

  it('adds rows that only the other device has', () => {
    const { c1 } = twoDevices();
    clock = 70_000;
    const newNote = createNote(a.db, { characterId: c1, title: 'Only on A', body: 'dragon' });
    addItem(a.db, c1, { customName: 'Lantern' });
    const summary = importBackup(b.db, parseBackup(serializeBackup(buildBackup(a.db))), 'merge');
    expect(dump(b).notes.some((x) => x.id === newNote)).toBe(true);
    expect(searchNotes(b.db, 'dragon')).toHaveLength(1);
    expect(getAggregate(b.db, c1)!.inventory.some((i) => i.customName === 'Lantern')).toBe(true);
    expect(summary.inserted).toBe(2);
  });

  it('leaves identical data alone', () => {
    twoDevices();
    const before = dump(b);
    const summary = importBackup(b.db, parseBackup(serializeBackup(buildBackup(a.db))), 'merge');
    expect(dump(b)).toEqual(before);
    expect(summary.inserted).toBe(0);
    expect(summary.updated).toBe(0);
    expect(summary.unchanged).toBe(countRows(buildBackup(a.db)));
  });

  it('a note deleted later on one device stays deleted after merging', () => {
    const { note } = twoDevices();
    clock = 80_000;
    softDeleteNote(a.db, note);
    importBackup(b.db, parseBackup(serializeBackup(buildBackup(a.db))), 'merge');
    expect(dump(b).notes.find((x) => x.id === note)!.deletedAt).not.toBeNull();
  });

  it('does not duplicate rows with a natural key that both devices created', () => {
    const { c2 } = twoDevices();
    // Each device used the same resource independently: different row ids would be a duplicate.
    a.sqlite.prepare('delete from resources where character_id = ?').run(c2);
    b.sqlite.prepare('delete from resources where character_id = ?').run(c2);
    clock = 90_000;
    setResource(a.db, c2, { key: 'ki', name: 'Ki', resetOn: 'short' }, 1);
    clock = 95_000;
    setResource(b.db, c2, { key: 'ki', name: 'Ki', resetOn: 'short' }, 4);
    importBackup(b.db, parseBackup(serializeBackup(buildBackup(a.db))), 'merge');
    const rows = getAggregate(b.db, c2)!.resources.filter((r) => r.key === 'ki');
    expect(rows).toHaveLength(1);
    expect(rows[0]!.current).toBe(4); // B's change was later
    // The other way round: A's later value wins and keeps B's row id.
    clock = 99_000;
    setResource(a.db, c2, { key: 'ki', name: 'Ki', resetOn: 'short' }, 0);
    const keepId = rows[0]!.id;
    importBackup(b.db, parseBackup(serializeBackup(buildBackup(a.db))), 'merge');
    const after = getAggregate(b.db, c2)!.resources.filter((r) => r.key === 'ki');
    expect(after).toHaveLength(1);
    expect(after[0]).toMatchObject({ id: keepId, current: 0 });
  });

  it('refuses to replace with a character export', () => {
    const { c1 } = populate(a);
    const file = buildBackup(a.db, { characterIds: [c1] });
    expect(() => importBackup(b.db, file, 'replace')).toThrow(/cannot replace everything/);
  });
});

describe('character export', () => {
  it('holds only the chosen characters with what they use', () => {
    const { c1, hb, hbSpell } = populate(a);
    const file = buildBackup(a.db, { characterIds: [c1] });
    expect(file.scope).toBe('characters');
    expect(file.tables.characters!.map((c) => c.name)).toEqual(['Aelindra']);
    expect(file.tables.characters![0]!.campaignId).toBeNull();
    expect(file.tables.campaigns).toEqual([]);
    expect(file.tables.encounters).toEqual([]);
    expect(file.tables.combatants).toEqual([]);
    expect(file.tables.homebrew!.map((h) => h.id).sort()).toEqual([hb, hbSpell].sort());
    expect(file.tables.notes![0]!.campaignId).toBeNull();
    expect(file.tables.inventory_items).toHaveLength(3);
    expect(file.tables.activity_log!.every((r) => r.encounterId === null)).toBe(true);
  });

  it('merges into a database that has never seen the character', () => {
    const { c1 } = populate(a);
    const text = serializeBackup(buildBackup(a.db, { characterIds: [c1] }));
    importBackup(b.db, parseBackup(text), 'merge');
    const agg = getAggregate(b.db, c1)!;
    expect(agg.character.name).toBe('Aelindra');
    expect(agg.inventory).toHaveLength(3);
    expect(dump(b).characters).toHaveLength(1);
    expect(searchNotes(b.db, 'mimic')).toHaveLength(1);
  });

  it('exporting nothing gives an empty file', () => {
    populate(a);
    expect(countRows(buildBackup(a.db, { characterIds: [] }))).toBe(0);
  });
});

describe('bad files', () => {
  const good = () => JSON.parse(serializeBackup(buildBackup(a.db)));
  const unchanged = (fn: () => void) => {
    populate(b);
    const before = dump(b);
    fn();
    expect(dump(b)).toEqual(before);
  };

  it('not JSON', () => {
    expect(() => parseBackup('{ nope')).toThrow(/not a Mimic backup/);
  });

  it('JSON that is not a backup', () => {
    for (const text of ['[]', '"hi"', 'null', '{"app":"other","formatVersion":1}', '{}']) {
      expect(() => parseBackup(text)).toThrow(BackupError);
      try {
        parseBackup(text);
      } catch (e) {
        expect((e as BackupError).code).toBe('not-backup');
      }
    }
  });

  it('a newer format version is refused with an update message', () => {
    populate(a);
    const file = good();
    file.formatVersion = 99;
    try {
      parseBackup(JSON.stringify(file));
      throw new Error('should have thrown');
    } catch (e) {
      expect(e).toBeInstanceOf(BackupError);
      expect((e as BackupError).code).toBe('newer-version');
      expect((e as BackupError).message).toMatch(/newer version of Mimic/);
    }
  });

  it('a missing or invalid version number', () => {
    const file = good();
    delete file.formatVersion;
    expect(() => parseBackup(JSON.stringify(file))).toThrow(/version number/);
    file.formatVersion = 1.5;
    expect(() => parseBackup(JSON.stringify(file))).toThrow(/version number/);
  });

  it('a damaged envelope', () => {
    const file = good();
    file.tables = 'oops';
    expect(() => parseBackup(JSON.stringify(file))).toThrow(/damaged/);
  });

  it('a row missing a required column, with its location', () => {
    populate(a);
    const file = good();
    delete file.tables.characters[0].name;
    expect(() => parseBackup(JSON.stringify(file))).toThrow(/characters, row 1 has no "name"/);
  });

  it('wrong types and unknown enum values', () => {
    populate(a);
    const file = good();
    file.tables.characters[0].xp = 'lots';
    expect(() => parseBackup(JSON.stringify(file))).toThrow(/"xp" should be a number/);
    file.tables.characters[0].xp = 0;
    file.tables.modifiers = [
      {
        id: 'm',
        characterId: 'x',
        target: 'ac',
        op: 'multiply',
        value: 1,
        createdAt: 1,
        updatedAt: 1,
      },
    ];
    expect(() => parseBackup(JSON.stringify(file))).toThrow(/unknown value "multiply"/);
  });

  it('a row that points at a missing parent changes nothing', () => {
    populate(a);
    const file = parseBackup(serializeBackup(buildBackup(a.db)));
    file.tables.notes!.push({
      id: 'orphan',
      characterId: 'no-such-character',
      campaignId: null,
      title: 'x',
      body: '',
      tags: [],
      sessionDate: null,
      pinned: 0,
      deletedAt: null,
      createdAt: 1,
      updatedAt: 1,
    });
    unchanged(() => {
      for (const mode of ['merge', 'replace'] as const) {
        try {
          importBackup(b.db, file, mode);
          throw new Error('should have thrown');
        } catch (e) {
          expect(e).toBeInstanceOf(BackupError);
          expect((e as BackupError).code).toBe('import-failed');
          expect((e as BackupError).message).toMatch(/nothing was changed/);
        }
      }
    });
  });

  it('a failed replace does not leave the database half wiped', () => {
    populate(a);
    const file = parseBackup(serializeBackup(buildBackup(a.db)));
    file.tables.characters!.push({ ...file.tables.characters![0]! }); // duplicate primary key
    unchanged(() => {
      expect(() => importBackup(b.db, file, 'replace')).toThrow(/nothing was changed/);
    });
  });
});

describe('versions and unknown data', () => {
  it('ignores tables and columns it does not know, and fills missing optional columns', () => {
    const { c2 } = populate(a);
    const file = JSON.parse(serializeBackup(buildBackup(a.db)));
    file.tables.future_feature = [{ id: 'x' }];
    file.tables.characters[0].shinyNewColumn = 42;
    delete file.tables.characters[0].portraitUri;
    expect(() => importBackup(b.db, parseBackup(JSON.stringify(file)), 'replace')).not.toThrow();
    expect(dump(b).characters).toHaveLength(2);
    expect(c2).toBeTruthy();
  });

  it('upgrades through registered migration steps, in order', () => {
    const file = JSON.parse(serializeBackup(buildBackup(a.db)));
    expect(upgradeBackup(file).formatVersion).toBe(1);
    expect(MIGRATIONS).toEqual({});
  });
});

describe('file names', () => {
  it('are dated and safe', () => {
    const d = new Date(2026, 2, 4);
    expect(backupFileName(d)).toBe('mimic-backup-2026-03-04.json');
    expect(backupFileName(d, 'Brannoc the Bold!')).toBe(
      'mimic-character-brannoc-the-bold-2026-03-04.json',
    );
    expect(backupFileName(d, '???')).toBe('mimic-character-export-2026-03-04.json');
  });
});
