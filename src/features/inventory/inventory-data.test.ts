/** @jest-environment node */
import fs from 'fs';
import path from 'path';

import type { CharacterAggregate } from '@/db/user/repos/characters';
import { loadRulesLookups } from '@/features/sheet/rules-lookups';
import { deriveCharacter } from '@/rules/character/derive';
import type { CharacterSnapshot } from '@/rules/character/types';
import { createTestSrdDb } from '@/test/srd-db';

import { loadInventory } from './inventory-data';

const { db, close } = createTestSrdDb();
afterAll(close);

const row = (id: string, over: Record<string, unknown>) => ({
  id,
  characterId: 'c1',
  itemRef: null,
  customName: null,
  quantity: 1,
  weightEachOverride: null,
  equipped: 0,
  attuned: 0,
  containerId: null,
  notes: '',
  sort: 0,
  createdAt: 1,
  updatedAt: 1,
  ...over,
});

describe('loadInventory', () => {
  it('joins bundled equipment, magic items and custom items', () => {
    const aggregate = {
      inventory: [
        row('a', { itemRef: 'srd:longsword', equipped: 1 }),
        row('b', { itemRef: 'srd:backpack', quantity: 2 }),
        row('c', { itemRef: 'srd:cloak-of-protection', attuned: 1 }),
        row('d', { customName: 'Lucky coin', weightEachOverride: 0.02 }),
        row('e', { itemRef: 'srd:longsword', weightEachOverride: 5 }),
      ],
    } as unknown as CharacterAggregate;
    const items = loadInventory(db, aggregate);

    expect(items[0]).toMatchObject({
      name: 'Longsword',
      weightEach: 3,
      equipped: true,
      equippable: true,
    });
    expect(items[1]).toMatchObject({ name: 'Backpack', quantity: 2, equippable: false });
    expect(items[2]).toMatchObject({
      name: 'Cloak of Protection',
      category: 'magic-item',
      requiresAttunement: true,
      attuned: true,
    });
    expect(items[3]).toMatchObject({
      name: 'Lucky coin',
      weightEach: 0.02,
      weightOverridden: true,
    });
    expect(items[4]).toMatchObject({ weightEach: 5, weightOverridden: true });
    expect(items.map((i) => i.isContainer)).toEqual([false, true, false, false, false]);
  });
});

describe('equipping changes the derived sheet', () => {
  const base = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, '..', '..', 'test', 'fixtures', 'golden', 'fighter-1-human.json'),
      'utf8',
    ),
  ).snapshot as CharacterSnapshot;

  const withItems = (equipped: boolean, dex = base.abilities.dex): CharacterSnapshot => ({
    ...base,
    abilities: { ...base.abilities, dex },
    inventory: [
      {
        itemIndex: 'chain-mail',
        name: 'Chain Mail',
        quantity: 1,
        weightEach: null,
        equipped,
        attuned: false,
      },
      {
        itemIndex: 'shield',
        name: 'Shield',
        quantity: 1,
        weightEach: null,
        equipped,
        attuned: false,
      },
    ],
  });
  const derive = (s: CharacterSnapshot) => deriveCharacter(s, loadRulesLookups(db, s));

  it('armor and a shield raise armor class only while equipped', () => {
    const off = derive(withItems(false)).armorClass.value;
    const on = derive(withItems(true)).armorClass.value;
    expect(on).toBe(19); // chain mail 16 + shield 2 + Defense fighting style 1
    expect(off).toBeLessThan(on);
  });

  it('carried weight counts items whether or not they are equipped', () => {
    const sheet = derive(withItems(false));
    expect(sheet.encumbrance.carried).toBe(55 + 6);
  });
});
