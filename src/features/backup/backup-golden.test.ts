/** @jest-environment node */
import fs from 'fs';
import path from 'path';

import { createCharacter, getAggregate } from '@/db/user/repos/characters';
import { snapshotFromAggregate } from '@/features/sheet/snapshot';
import { loadRulesLookups } from '@/features/sheet/rules-lookups';
import { deriveCharacter } from '@/rules/character/derive';
import type { CharacterSnapshot } from '@/rules/character/types';
import { createTestUserDb } from '@/test/db';
import { createTestSrdDb } from '@/test/srd-db';

import { buildBackup, serializeBackup } from './export';
import { importBackup, parseBackup } from './import';

const srd = createTestSrdDb();
afterAll(srd.close);

const dir = path.join(__dirname, '..', '..', 'test', 'fixtures', 'golden');
const fixtures = fs
  .readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({
    name: f.replace('.json', ''),
    snapshot: JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).snapshot as CharacterSnapshot,
  }));

const settings = { encumbranceVariant: 'standard', coinWeight: false } as const;
const ref = (i: string | null) => (i ? `srd:${i}` : null);

describe('backup round trip with the golden characters', () => {
  it('has all ten characters', () => expect(fixtures).toHaveLength(10));

  it('restores every character so that the rules engine derives the same sheet', () => {
    const a = createTestUserDb();
    const b = createTestUserDb();
    const ids = fixtures.map(({ snapshot: s }) =>
      createCharacter(a.db, {
        name: s.name,
        raceRef: ref(s.raceIndex),
        subraceRef: ref(s.subraceIndex),
        abilities: s.abilities,
        classes: s.classes.map((c) => ({
          classRef: `srd:${c.classIndex}`,
          subclassRef: ref(c.subclassIndex),
          level: c.level,
          hpRolls: c.hpRolls,
        })),
        proficiencies: s.proficiencies,
        inventory: s.inventory.map((i) => ({
          itemRef: ref(i.itemIndex),
          quantity: i.quantity,
          equipped: i.equipped,
        })),
      } as never),
    );

    const derive = (db: typeof a, id: string) => {
      const snap = snapshotFromAggregate(getAggregate(db.db, id)!, settings);
      return deriveCharacter(snap, loadRulesLookups(srd.db, snap));
    };
    const before = ids.map((id) => derive(a, id));

    importBackup(b.db, parseBackup(serializeBackup(buildBackup(a.db))), 'replace');
    const after = ids.map((id) => derive(b, id));

    expect(after).toEqual(before);
    expect(getAggregate(b.db, ids[0]!)).toEqual(getAggregate(a.db, ids[0]!));
    // The characters really were derived with content (not an empty sheet).
    expect(before.map((s) => s.armorClass.value).every((ac) => ac >= 10)).toBe(true);
    expect(before.some((s) => s.spellcasting.length > 0)).toBe(true);

    a.sqlite.close();
    b.sqlite.close();
  });
});
