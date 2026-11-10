/** @jest-environment node */
import { createCharacter, getAggregate } from '@/db/user/repos/characters';
import { setClock } from '@/db/user/repos/common';
import { inventoryItems, modifiers } from '@/db/user/schema';
import { deriveCharacter } from '@/rules/character/derive';
import { createTestUserDb } from '@/test/db';
import { createTestSrdDb } from '@/test/srd-db';

import { loadRulesLookups } from './rules-lookups';
import { contentIndex, snapshotFromAggregate } from './snapshot';

const { db: srd, close } = createTestSrdDb();
afterAll(close);
afterEach(() => setClock());

const settings = { encumbranceVariant: 'standard' as const, coinWeight: false };

describe('contentIndex', () => {
  it('strips the srd: prefix and keeps homebrew refs whole', () => {
    expect(contentIndex('srd:fighter')).toBe('fighter');
    expect(contentIndex('srd:tob-2023:aboleth')).toBe('tob-2023:aboleth');
    expect(contentIndex('hb:abc')).toBe('hb:abc');
    expect(contentIndex(null)).toBeNull();
  });
});

describe('snapshotFromAggregate', () => {
  it('round-trips a stored character through the rules engine', () => {
    const t = createTestUserDb();
    const id = createCharacter(t.db, {
      name: 'Brannoc',
      raceRef: 'srd:human',
      backgroundRef: 'srd:acolyte',
      abilities: { str: 15, dex: 13, con: 14, int: 10, wis: 12, cha: 8 },
      classes: [{ classRef: 'srd:fighter', level: 1 }],
      choices: [
        { key: 'class:fighter:1:fighting-style', value: ['fighter-fighting-style-defense'] },
      ],
      proficiencies: [
        { kind: 'skill', ref: 'athletics', source: 'class' },
        { kind: 'skill', ref: 'perception', source: 'class' },
      ],
      hpCurrent: 12,
      currency: { gp: 15 },
    });
    t.db
      .insert(inventoryItems)
      .values([
        {
          id: 'a',
          characterId: id,
          itemRef: 'srd:chain-mail',
          equipped: 1,
          createdAt: 1,
          updatedAt: 1,
        },
        {
          id: 'b',
          characterId: id,
          itemRef: 'srd:shield',
          equipped: 1,
          createdAt: 1,
          updatedAt: 1,
        },
        {
          id: 'c',
          characterId: id,
          customName: 'Lucky coin',
          weightEachOverride: 0,
          createdAt: 1,
          updatedAt: 1,
        },
      ])
      .run();

    const snap = snapshotFromAggregate(getAggregate(t.db, id)!, settings);
    expect(snap).toMatchObject({
      name: 'Brannoc',
      raceIndex: 'human',
      backgroundIndex: 'acolyte',
      classes: [{ classIndex: 'fighter', subclassIndex: null, level: 1, hpRolls: [] }],
      coins: { gp: 15 },
      hp: { current: 12, temp: 0, maxOverride: null },
    });
    expect(snap.inventory.map((i) => [i.itemIndex, i.name, i.equipped])).toEqual(
      expect.arrayContaining([
        ['chain-mail', 'chain-mail', true],
        ['shield', 'shield', true],
        [null, 'Lucky coin', false],
      ]),
    );

    const sheet = deriveCharacter(snap, loadRulesLookups(srd, snap));
    // Same character as the "fighter-1-human" golden fixture: AC 19, 12 HP, Athletics +5.
    expect(sheet.armorClass.value).toBe(19);
    expect(sheet.hp.max.value).toBe(12);
    expect(sheet.skills.athletics!.value).toBe(5);
    expect(sheet.warnings).toEqual([]);
  });

  it('carries modifiers over with their labels and active flag', () => {
    const t = createTestUserDb();
    const id = createCharacter(t.db, {
      name: 'X',
      classes: [{ classRef: 'srd:fighter', level: 1 }],
    });
    t.db
      .insert(modifiers)
      .values({
        id: 'm',
        characterId: id,
        target: 'ac',
        op: 'add',
        value: 1,
        sourceLabel: 'Ring',
        active: 0,
        createdAt: 1,
        updatedAt: 1,
      })
      .run();
    const snap = snapshotFromAggregate(getAggregate(t.db, id)!, settings);
    expect(snap.modifiers).toEqual([
      { target: 'ac', op: 'add', value: 1, label: 'Ring', active: false },
    ]);
  });

  it('reports homebrew classes as unknown instead of crashing', () => {
    const t = createTestUserDb();
    const id = createCharacter(t.db, {
      name: 'X',
      classes: [{ classRef: 'hb:custom-class', level: 2 }],
    });
    const snap = snapshotFromAggregate(getAggregate(t.db, id)!, settings);
    const sheet = deriveCharacter(snap, loadRulesLookups(srd, snap));
    expect(sheet.warnings).toEqual(['Unknown class "hb:custom-class"']);
  });
});
