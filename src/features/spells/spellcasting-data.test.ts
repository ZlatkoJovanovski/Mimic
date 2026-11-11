/** @jest-environment node */
import fs from 'fs';
import path from 'path';

import type { CharacterAggregate } from '@/db/user/repos/characters';
import { loadRulesLookups } from '@/features/sheet/rules-lookups';
import { deriveCharacter } from '@/rules/character/derive';
import type { CharacterSnapshot } from '@/rules/character/types';
import { createTestSrdDb } from '@/test/srd-db';

import { loadSpellcasting } from './spellcasting-data';

const { db, close } = createTestSrdDb();
afterAll(close);

const snapshot = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, '..', '..', 'test', 'fixtures', 'golden', 'wizard-5-high-elf.json'),
    'utf8',
  ),
).snapshot as CharacterSnapshot;

const spellRow = (id: string, ref: string, prepared = 1, always = 0) => ({
  id,
  characterId: 'c1',
  spellRef: ref,
  classRef: 'srd:wizard',
  prepared,
  alwaysPrepared: always,
  notes: '',
  createdAt: 1,
  updatedAt: 1,
});

describe('loadSpellcasting', () => {
  it('combines slot tables, usage, limits and the spell list for a level 5 wizard', () => {
    const sheet = deriveCharacter(snapshot, loadRulesLookups(db, snapshot));
    const aggregate = {
      character: { concentrationSpellRef: 'srd:bless' },
      spells: [
        spellRow('b', 'srd:shield'),
        spellRow('a', 'srd:fire-bolt'),
        spellRow('c', 'srd:fireball', 0),
        spellRow('x', 'srd:not-a-spell'),
      ],
      slotUsage: [{ characterId: 'c1', kind: 'standard', slotLevel: 1, used: 2, updatedAt: 1 }],
    } as unknown as CharacterAggregate;

    const data = loadSpellcasting(db, { aggregate, snapshot, sheet });
    expect(data.totals.standard).toEqual([4, 3, 2, 0, 0, 0, 0, 0, 0]);
    expect(data.slotState.used).toEqual([2, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(data.slotState.pact).toBeNull();
    expect(data.concentrationRef).toBe('srd:bless');

    expect(data.casters).toHaveLength(1);
    expect(data.casters[0]).toMatchObject({
      classIndex: 'wizard',
      name: 'Wizard',
      style: 'spellbook',
      dc: 14,
      attack: 6,
      preparedLimit: 8, // Intelligence +3, level 5
      cantripsKnown: 4,
      maxSpellLevel: 3,
    });

    // Sorted by level then name; unknown spells are skipped.
    expect(data.spells.map((s) => s.name)).toEqual(['Fire Bolt', 'Shield', 'Fireball']);
    expect(data.spells[2]).toMatchObject({ prepared: false, level: 3 });
    expect(data.spells[0]).toMatchObject({ level: 0, concentration: false });
  });
});
