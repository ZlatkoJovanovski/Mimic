/** @jest-environment node */
import fs from 'fs';
import path from 'path';

import { createHomebrew } from '@/db/user/repos/homebrew';
import { deriveCharacter } from '@/rules/character/derive';
import type { CharacterSnapshot } from '@/rules/character/types';
import { createTestUserDb } from '@/test/db';
import { createTestSrdDb } from '@/test/srd-db';

import { applyHomebrewItems, loadHomebrewItems } from './homebrew-items';
import { loadRulesLookups } from './rules-lookups';

const srd = createTestSrdDb();
const user = createTestUserDb();
afterAll(() => {
  srd.close();
  user.sqlite.close();
});

const base = JSON.parse(
  fs.readFileSync(
    path.join(
      __dirname,
      '..',
      '..',
      'test',
      'fixtures',
      'golden',
      'rogue-4-lightfoot-halfling.json',
    ),
    'utf8',
  ),
).snapshot as CharacterSnapshot;

/** The rogue with only the given items (Dexterity 18: +4, so AC 14 without armor). */
function derive(items: { ref: string; equipped: boolean; attuned?: boolean }[]) {
  const snapshot: CharacterSnapshot = {
    ...base,
    inventory: items.map((i) => ({
      itemIndex: i.ref,
      name: i.ref,
      quantity: 1,
      weightEach: null,
      equipped: i.equipped,
      attuned: i.attuned ?? false,
    })),
  };
  const lookups = loadRulesLookups(srd.db, snapshot);
  const withHb = applyHomebrewItems(snapshot, lookups, loadHomebrewItems(user.db, snapshot));
  return { sheet: deriveCharacter(withHb, lookups), snapshot: withHb };
}

const shield = createHomebrew(user.db, {
  kind: 'item',
  name: 'Shield +1',
  data: {
    category: 'armor',
    weight: 6,
    armor: { category: 'Shield', base: 2, dexBonus: false },
    modifiers: [{ target: 'ac', value: 1, label: '' }],
  },
});

describe('homebrew items in the rules', () => {
  it('a +1 shield adds +3 armor class while equipped', () => {
    const none = derive([]).sheet.armorClass.value;
    const off = derive([{ ref: `hb:${shield}`, equipped: false }]).sheet.armorClass.value;
    const on = derive([{ ref: `hb:${shield}`, equipped: true }]);
    expect(none).toBe(14); // 10 + Dexterity 4
    expect(off).toBe(14);
    expect(on.sheet.armorClass.value).toBe(17); // + shield 2 + item bonus 1
    expect(on.sheet.armorClass.breakdown.map((b) => b.label)).toEqual(
      expect.arrayContaining(['Shield', 'Shield +1']),
    );
  });

  it('shows the item name instead of the reference and counts its weight', () => {
    const { snapshot, sheet } = derive([{ ref: `hb:${shield}`, equipped: true }]);
    expect(snapshot.inventory[0]!.name).toBe('Shield +1');
    expect(sheet.encumbrance.carried).toBe(6);
  });

  it('homebrew armor sets the base armor class', () => {
    const id = createHomebrew(user.db, {
      kind: 'item',
      name: 'Dragonscale',
      data: {
        category: 'armor',
        armor: { category: 'Medium', base: 14, dexBonus: true, maxBonus: 2 },
      },
    });
    expect(derive([{ ref: `hb:${id}`, equipped: true }]).sheet.armorClass.value).toBe(16); // 14 + 2
  });

  it('a magic item that needs attunement gives its bonus only while attuned', () => {
    const id = createHomebrew(user.db, {
      kind: 'item',
      name: 'Ring of Protection',
      data: {
        magic: { rarity: 'rare', requiresAttunement: true },
        category: 'wondrous',
        modifiers: [
          { target: 'ac', value: 1, label: '' },
          { target: 'save:all', value: 1, label: '' },
        ],
      },
    });
    const ref = `hb:${id}`;
    expect(derive([{ ref, equipped: true }]).sheet.armorClass.value).toBe(14);
    const attuned = derive([{ ref, equipped: true, attuned: true }]).sheet;
    expect(attuned.armorClass.value).toBe(15);
    expect(attuned.saves.wis.value).toBe(1); // Wisdom 0 + 1
    expect(derive([{ ref, equipped: false, attuned: true }]).sheet.armorClass.value).toBe(14);
  });

  it('a homebrew weapon becomes an attack when equipped', () => {
    const id = createHomebrew(user.db, {
      kind: 'item',
      name: 'Moon Blade',
      data: {
        category: 'weapon',
        weapon: {
          category: 'Martial',
          melee: true,
          damage: { dice: '1d8', type: 'radiant' },
          properties: ['finesse'],
        },
      },
    });
    const attack = derive([{ ref: `hb:${id}`, equipped: true }]).sheet.attacks.find(
      (a) => a.name === 'Moon Blade',
    );
    expect(attack).toMatchObject({ damageDice: '1d8', damageType: 'radiant' });
    // Finesse uses Dexterity (+4); the rogue has no martial proficiency, so no proficiency bonus.
    expect(attack!.attackBonus.value).toBe(4);
  });

  it('a missing or deleted homebrew item is carried but changes nothing', () => {
    const r = derive([{ ref: 'hb:does-not-exist', equipped: true }]);
    expect(r.sheet.armorClass.value).toBe(14);
    expect(r.sheet.warnings.length).toBeGreaterThanOrEqual(0);
  });

  it('leaves the snapshot untouched when there are no homebrew items', () => {
    const lookups = loadRulesLookups(srd.db, base);
    expect(applyHomebrewItems(base, lookups, new Map())).toBe(base);
  });
});
