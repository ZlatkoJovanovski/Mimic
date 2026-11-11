/** @jest-environment node */
import fs from 'fs';
import path from 'path';

import type { CharacterAggregate } from '@/db/user/repos/characters';
import { createHomebrew } from '@/db/user/repos/homebrew';
import { loadInventory } from '@/features/inventory/inventory-data';
import { loadRulesLookups } from '@/features/sheet/rules-lookups';
import { loadSpellcasting } from '@/features/spells/spellcasting-data';
import { deriveCharacter } from '@/rules/character/derive';
import type { CharacterSnapshot } from '@/rules/character/types';
import { createTestUserDb } from '@/test/db';
import { createTestSrdDb } from '@/test/srd-db';

const srd = createTestSrdDb();
const user = createTestUserDb();
afterAll(() => {
  srd.close();
  user.sqlite.close();
});

describe('homebrew in inventory', () => {
  it('shows name, weight, attunement and a badge flag for homebrew items', () => {
    const shield = createHomebrew(user.db, {
      kind: 'item',
      name: 'Shield +1',
      data: { category: 'armor', weight: 6, armor: { category: 'Shield', base: 2 } },
    });
    const ring = createHomebrew(user.db, {
      kind: 'item',
      name: 'Ring of Luck',
      data: { magic: { rarity: 'rare', requiresAttunement: true } },
    });
    const row = (id: string, itemRef: string | null, over = {}) => ({
      id,
      characterId: 'c1',
      itemRef,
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
    const aggregate = {
      inventory: [
        row('a', `hb:${shield}`),
        row('b', `hb:${ring}`),
        row('c', 'hb:gone'),
        row('d', 'srd:longsword'),
      ],
    } as unknown as CharacterAggregate;
    const items = loadInventory(srd.db, aggregate, user.db);
    expect(items[0]).toMatchObject({
      name: 'Shield +1',
      weightEach: 6,
      equippable: true,
      homebrew: true,
      requiresAttunement: false,
    });
    expect(items[1]).toMatchObject({
      name: 'Ring of Luck',
      requiresAttunement: true,
      equippable: false,
    });
    expect(items[2]).toMatchObject({ name: 'Homebrew item', homebrew: true, equippable: false });
    expect(items[3]).toMatchObject({ name: 'Longsword', homebrew: false });
  });
});

describe('homebrew spells in the spell list', () => {
  const snapshot = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, '..', '..', 'test', 'fixtures', 'golden', 'wizard-5-high-elf.json'),
      'utf8',
    ),
  ).snapshot as CharacterSnapshot;

  it('lists a homebrew spell next to bundled ones, and skips a missing one', () => {
    const hb = createHomebrew(user.db, {
      kind: 'spell',
      name: 'Moonbeam of Doom',
      data: { level: 2, school: 'Evocation', concentration: true, desc: 'A silvery column.' },
    });
    const spell = (id: string, ref: string) => ({
      id,
      characterId: 'c1',
      spellRef: ref,
      classRef: 'srd:wizard',
      prepared: 1,
      alwaysPrepared: 0,
      notes: '',
      createdAt: 1,
      updatedAt: 1,
    });
    const aggregate = {
      character: { concentrationSpellRef: null },
      spells: [spell('1', 'srd:shield'), spell('2', `hb:${hb}`), spell('3', 'hb:gone')],
      slotUsage: [],
    } as unknown as CharacterAggregate;
    const sheet = deriveCharacter(snapshot, loadRulesLookups(srd.db, snapshot));
    const data = loadSpellcasting(srd.db, { aggregate, snapshot, sheet }, user.db);

    expect(data.spells.map((s) => [s.name, s.level, s.homebrew])).toEqual([
      ['Shield', 1, false],
      ['Moonbeam of Doom', 2, true],
    ]);
    expect(data.spells[1]).toMatchObject({ concentration: true, school: 'Evocation' });
  });
});
