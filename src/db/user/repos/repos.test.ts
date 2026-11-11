/** @jest-environment node */
import { newId, setIdGenerator } from '@/domain/ids';
import { createTestUserDb, type TestUserDb } from '@/test/db';

import {
  createCampaign,
  getCampaign,
  listCampaigns,
  softDeleteCampaign,
  updateCampaign,
} from './campaigns';
import { setClock } from './common';
import {
  createCharacter,
  duplicateCharacter,
  getAggregate,
  getAggregates,
  listCharacters,
  restoreCharacter,
  softDeleteCharacter,
  updateCharacter,
} from './characters';
import { inventoryItems, characterConditions, spellSlotUsage } from '../schema';

let t: TestUserDb;
let clock = 1000;
let n = 0;

beforeEach(() => {
  t = createTestUserDb();
  clock = 1000;
  n = 0;
  setClock(() => clock);
  setIdGenerator(() => `id-${++n}`);
});
afterEach(() => {
  setClock();
  setIdGenerator();
});

const elara = {
  name: 'Elara',
  raceRef: 'srd:elf',
  backgroundRef: 'srd:acolyte',
  abilities: { str: 8, dex: 14, con: 12, int: 16, wis: 13, cha: 10 },
  abilityMethod: 'standard-array' as const,
  classes: [{ classRef: 'srd:wizard', level: 3, hpRolls: [4, 5] }],
  hpCurrent: 18,
  choices: [{ key: 'class:wizard:1:cantrips', value: ['fire-bolt', 'mage-hand', 'light'] }],
  proficiencies: [{ kind: 'skill' as const, ref: 'arcana', source: 'class' as const }],
};

describe('createCharacter / getAggregate', () => {
  it('creates a character with classes, choices and proficiencies', () => {
    const id = createCharacter(t.db, elara);
    const a = getAggregate(t.db, id);
    expect(a?.character).toMatchObject({
      name: 'Elara',
      int: 16,
      hpCurrent: 18,
      raceRef: 'srd:elf',
    });
    expect(a?.character.createdAt).toBe(1000);
    expect(a?.classes).toHaveLength(1);
    expect(a?.classes[0]).toMatchObject({
      classRef: 'srd:wizard',
      level: 3,
      ordinal: 0,
      hpRolls: [4, 5],
    });
    expect(a?.choices[0]?.value).toEqual(['fire-bolt', 'mage-hand', 'light']);
    expect(a?.proficiencies[0]).toMatchObject({
      kind: 'skill',
      ref: 'arcana',
      level: 'proficient',
    });
  });

  it('orders multiclass entries by ordinal', () => {
    const id = createCharacter(t.db, {
      name: 'Mix',
      classes: [
        { classRef: 'srd:fighter', level: 2 },
        { classRef: 'srd:wizard', level: 1 },
      ],
    });
    expect(getAggregate(t.db, id)?.classes.map((c) => c.classRef)).toEqual([
      'srd:fighter',
      'srd:wizard',
    ]);
  });

  it('validates input and creates nothing when invalid', () => {
    expect(() =>
      createCharacter(t.db, { name: '  ', classes: [{ classRef: 'srd:fighter', level: 1 }] }),
    ).toThrow();
    expect(() => createCharacter(t.db, { name: 'No class', classes: [] })).toThrow();
    expect(() =>
      createCharacter(t.db, { name: 'Bad', classes: [{ classRef: 'fighter', level: 1 }] }),
    ).toThrow();
    expect(() =>
      createCharacter(t.db, { name: 'Big', classes: [{ classRef: 'srd:fighter', level: 21 }] }),
    ).toThrow();
    expect(listCharacters(t.db)).toEqual([]);
  });

  it('returns undefined for unknown ids', () => {
    expect(getAggregate(t.db, 'nope')).toBeUndefined();
  });
});

describe('listCharacters', () => {
  it('summarises classes and total level, newest change first', () => {
    createCharacter(t.db, { name: 'Old', classes: [{ classRef: 'srd:fighter', level: 1 }] });
    clock = 2000;
    createCharacter(t.db, {
      name: 'New',
      classes: [
        { classRef: 'srd:cleric', level: 2 },
        { classRef: 'srd:rogue', level: 3 },
      ],
    });
    const list = listCharacters(t.db);
    expect(list.map((c) => c.name)).toEqual(['New', 'Old']);
    expect(list[0]).toMatchObject({ totalLevel: 5 });
    expect(list[0]?.classes.map((c) => c.classRef)).toEqual(['srd:cleric', 'srd:rogue']);
  });

  it('filters by campaign', () => {
    const camp = createCampaign(t.db, { name: 'Storm King' });
    createCharacter(t.db, {
      name: 'In',
      campaignId: camp.id,
      classes: [{ classRef: 'srd:monk', level: 1 }],
    });
    createCharacter(t.db, { name: 'Out', classes: [{ classRef: 'srd:monk', level: 1 }] });
    expect(listCharacters(t.db, { campaignId: camp.id }).map((c) => c.name)).toEqual(['In']);
  });
});

describe('updateCharacter', () => {
  it('applies a patch and bumps updated_at automatically', () => {
    const id = createCharacter(t.db, elara);
    clock = 5000;
    updateCharacter(t.db, id, { hpCurrent: 7, gp: 25, inspiration: 1 });
    const c = getAggregate(t.db, id)!.character;
    expect(c).toMatchObject({
      hpCurrent: 7,
      gp: 25,
      inspiration: 1,
      createdAt: 1000,
      updatedAt: 5000,
    });
  });

  it('rejects out-of-range values and unknown fields', () => {
    const id = createCharacter(t.db, elara);
    expect(() => updateCharacter(t.db, id, { exhaustion: 9 })).toThrow();
    expect(() => updateCharacter(t.db, id, { str: 0 })).toThrow();
    expect(() => updateCharacter(t.db, id, { id: 'other' } as never)).toThrow();
    expect(getAggregate(t.db, id)!.character.exhaustion).toBe(0);
  });

  it('ignores an empty patch', () => {
    const id = createCharacter(t.db, elara);
    clock = 9000;
    updateCharacter(t.db, id, {});
    expect(getAggregate(t.db, id)!.character.updatedAt).toBe(1000);
  });
});

describe('soft delete', () => {
  it('hides the character from list and aggregate, and can restore it', () => {
    const id = createCharacter(t.db, elara);
    clock = 3000;
    softDeleteCharacter(t.db, id);
    expect(listCharacters(t.db)).toEqual([]);
    expect(getAggregate(t.db, id)).toBeUndefined();
    restoreCharacter(t.db, id);
    expect(listCharacters(t.db)).toHaveLength(1);
  });
});

describe('duplicateCharacter', () => {
  it('copies content under new ids and keeps container links', () => {
    const id = createCharacter(t.db, elara);
    t.db
      .insert(inventoryItems)
      .values([
        { id: 'bag', characterId: id, customName: 'Bag', createdAt: 1, updatedAt: 1 },
        {
          id: 'rope',
          characterId: id,
          customName: 'Rope',
          containerId: 'bag',
          createdAt: 1,
          updatedAt: 1,
        },
      ])
      .run();
    t.db
      .insert(spellSlotUsage)
      .values({ characterId: id, kind: 'standard', slotLevel: 1, used: 2, updatedAt: 1 })
      .run();
    t.db
      .insert(characterConditions)
      .values({ characterId: id, conditionRef: 'srd:poisoned', updatedAt: 1 })
      .run();

    clock = 4000;
    const copyId = duplicateCharacter(t.db, id)!;
    expect(copyId).not.toBe(id);
    const a = getAggregate(t.db, id)!;
    const b = getAggregate(t.db, copyId)!;

    expect(b.character).toMatchObject({
      name: 'Elara (copy)',
      int: 16,
      hpCurrent: 18,
      createdAt: 4000,
    });
    expect(b.classes).toHaveLength(1);
    expect(b.classes[0]).toMatchObject({ classRef: 'srd:wizard', level: 3, hpRolls: [4, 5] });
    expect(b.classes[0]!.id).not.toBe(a.classes[0]!.id);
    expect(b.choices[0]?.value).toEqual(a.choices[0]?.value);
    expect(b.slotUsage[0]).toMatchObject({ slotLevel: 1, used: 2, characterId: copyId });
    expect(b.conditions[0]?.conditionRef).toBe('srd:poisoned');

    const bag = b.inventory.find((i) => i.customName === 'Bag')!;
    const rope = b.inventory.find((i) => i.customName === 'Rope')!;
    expect(bag.id).not.toBe('bag');
    expect(rope.containerId).toBe(bag.id);
    // The original is untouched.
    expect(a.inventory.find((i) => i.id === 'rope')?.containerId).toBe('bag');
  });

  it('accepts a custom name and returns undefined for unknown ids', () => {
    const id = createCharacter(t.db, elara);
    const copy = duplicateCharacter(t.db, id, { name: 'Twin' })!;
    expect(getAggregate(t.db, copy)!.character.name).toBe('Twin');
    expect(duplicateCharacter(t.db, 'nope')).toBeUndefined();
  });
});

describe('campaigns', () => {
  it('creates, lists, updates and soft deletes', () => {
    const c = createCampaign(t.db, { name: ' Curse of Strahd ' });
    expect(c.name).toBe('Curse of Strahd');
    expect(getCampaign(t.db, c.id)?.description).toBe('');
    clock = 2000;
    updateCampaign(t.db, c.id, { description: 'Gothic horror' });
    expect(getCampaign(t.db, c.id)).toMatchObject({
      description: 'Gothic horror',
      updatedAt: 2000,
    });
    softDeleteCampaign(t.db, c.id);
    expect(listCampaigns(t.db)).toEqual([]);
    expect(getCampaign(t.db, c.id)).toBeUndefined();
  });

  it('rejects an empty name', () => {
    expect(() => createCampaign(t.db, { name: ' ' })).toThrow();
  });

  it('uses the injected id generator', () => {
    expect(newId()).toBe('id-1');
  });
});

describe('getAggregates (batched load)', () => {
  const make = (name: string) =>
    createCharacter(t.db, {
      name,
      raceRef: 'srd:human',
      classes: [{ classRef: 'srd:fighter', level: 2 }],
      abilities: { str: 15, dex: 12, con: 14, int: 8, wis: 10, cha: 10 },
      inventory: [{ itemRef: 'srd:longsword', quantity: 1, equipped: true }],
      spells: [],
    } as never);

  it('gives the same result as loading one character at a time', () => {
    const ids = ['A', 'B', 'C'].map(make);
    const batch = getAggregates(t.db, ids);
    expect(batch.size).toBe(3);
    for (const id of ids) expect(batch.get(id)).toEqual(getAggregate(t.db, id));
    expect(batch.get(ids[0]!)!.inventory).toHaveLength(1);
  });

  it('leaves out deleted and unknown characters, and handles an empty list', () => {
    const [a, b] = [make('A'), make('B')];
    softDeleteCharacter(t.db, b);
    const batch = getAggregates(t.db, [a, b, 'nope']);
    expect([...batch.keys()]).toEqual([a]);
    expect(getAggregates(t.db, []).size).toBe(0);
    expect(getAggregate(t.db, 'nope')).toBeUndefined();
  });

  it('copes with more characters than one query can take', () => {
    const real = [make('A'), make('B')];
    const many = [...Array.from({ length: 900 }, (_, i) => `ghost-${i}`), ...real];
    expect([...getAggregates(t.db, many).keys()].sort()).toEqual([...real].sort());
  });
});
