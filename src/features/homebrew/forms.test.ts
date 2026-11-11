import type { HomebrewEntry } from '@/db/user/repos/homebrew';
import { homebrewInputSchema, validateHomebrew, type HomebrewKind } from '@/domain/homebrew';

import {
  emptyForm,
  formFromEntry,
  formToInput,
  type ItemForm,
  type MonsterForm,
  type SpellForm,
} from './forms';

const entryOf = (input: ReturnType<typeof formToInput>): HomebrewEntry => {
  const parsed = homebrewInputSchema.parse(input);
  return { ...parsed, id: 'x', createdAt: 1, updatedAt: 1 } as HomebrewEntry;
};

describe('empty forms', () => {
  it('give a helpful message until the required fields are filled in', () => {
    for (const kind of ['item', 'spell', 'feature', 'monster', 'condition'] as HomebrewKind[]) {
      const r = validateHomebrew(formToInput(emptyForm(kind)));
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.message).toMatch(/name/i);
    }
  });

  it('are valid once named (spells and conditions also need a description)', () => {
    expect(validateHomebrew(formToInput({ ...emptyForm('item'), name: 'Rope' })).ok).toBe(true);
    expect(validateHomebrew(formToInput({ ...emptyForm('monster'), name: 'Blob' })).ok).toBe(true);
    expect(validateHomebrew(formToInput({ ...emptyForm('feature'), name: 'Grit' })).ok).toBe(true);
    const spell = { ...(emptyForm('spell') as SpellForm), name: 'Glow' };
    const noDesc = validateHomebrew(formToInput(spell));
    expect(noDesc.ok).toBe(false);
    expect(validateHomebrew(formToInput({ ...spell, desc: 'A soft light.' })).ok).toBe(true);
  });
});

describe('+1 shield', () => {
  const shield: ItemForm = {
    ...(emptyForm('item') as ItemForm),
    name: 'Shield +1',
    category: 'armor',
    weight: '6',
    costGp: '10.5',
    armorOn: true,
    armorCategory: 'Shield',
    armorBase: '2',
    armorDex: true, // ignored for shields
    magicOn: true,
    modifiers: [{ target: 'ac', value: '1', label: 'Shield +1' }],
  };

  it('converts text to numbers and clean data', () => {
    const r = validateHomebrew(formToInput(shield));
    expect(r.ok && r.value.kind === 'item' && r.value.data).toMatchObject({
      weight: 6,
      costCp: 1050,
      armor: { category: 'Shield', base: 2, dexBonus: false, maxBonus: null, strMinimum: 0 },
      magic: { rarity: 'uncommon', requiresAttunement: false },
      modifiers: [{ target: 'ac', op: 'add', value: 1, label: 'Shield +1' }],
    });
  });

  it('survives a trip through the saved entry back into a form', () => {
    const back = formFromEntry(entryOf(formToInput(shield))) as ItemForm;
    expect(back).toMatchObject({
      name: 'Shield +1',
      armorOn: true,
      armorCategory: 'Shield',
      armorBase: '2',
      armorDex: false,
      weight: '6',
      costGp: '10.5',
      magicOn: true,
      weaponOn: false,
      modifiers: [{ target: 'ac', value: '1', label: 'Shield +1' }],
    });
    expect(formToInput(back)).toEqual(formToInput({ ...shield, armorDex: false }));
  });

  it('reports a modifier problem readably', () => {
    const bad = { ...shield, modifiers: [{ target: 'luck', value: '1', label: '' }] };
    const r = validateHomebrew(formToInput(bad));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toContain('Unknown modifier target');
  });

  it('ignores a blank modifier row', () => {
    const blank = { ...shield, modifiers: [{ target: '', value: '', label: '' }] };
    const r = validateHomebrew(formToInput(blank));
    expect(r.ok && r.value.kind === 'item' && r.value.data.modifiers).toEqual([]);
  });
});

describe('weapon', () => {
  it('turns versatile dice and properties into data, and rejects bad dice', () => {
    const sword: ItemForm = {
      ...(emptyForm('item') as ItemForm),
      name: 'Moon Blade',
      category: 'weapon',
      weaponOn: true,
      weaponCategory: 'Martial',
      damageDice: '1d8',
      damageType: 'radiant',
      twoHandedDice: '1d10',
      properties: 'Versatile, Finesse',
    };
    const r = validateHomebrew(formToInput(sword));
    expect(r.ok && r.value.kind === 'item' && r.value.data.weapon).toMatchObject({
      damage: { dice: '1d8', type: 'radiant' },
      twoHandedDamage: { dice: '1d10', type: 'radiant' },
      properties: ['versatile', 'finesse'],
    });
    expect(validateHomebrew(formToInput({ ...sword, damageDice: 'lots' })).ok).toBe(false);
    const back = formFromEntry(entryOf(formToInput(sword))) as ItemForm;
    expect(back).toMatchObject({
      weaponOn: true,
      twoHandedDice: '1d10',
      properties: 'versatile, finesse',
    });
  });
});

describe('spell', () => {
  it('round trips components, classes and damage', () => {
    const f: SpellForm = {
      ...(emptyForm('spell') as SpellForm),
      name: 'Moonbeam of Doom',
      level: '2',
      school: 'Evocation',
      concentration: true,
      components: ['M', 'V'],
      material: 'a moonstone',
      desc: 'A silvery column falls.',
      damageDice: '2d10',
      damageType: 'radiant',
      classes: 'Druid, Wizard',
    };
    const r = validateHomebrew(formToInput(f));
    expect(r.ok && r.value.kind === 'spell' && r.value.data).toMatchObject({
      level: 2,
      components: ['V', 'M'],
      material: 'a moonstone',
      damage: { dice: '2d10', type: 'radiant' },
      classIndexes: ['druid', 'wizard'],
    });
    const back = formFromEntry(entryOf(formToInput(f))) as SpellForm;
    expect(back).toMatchObject({
      level: '2',
      classes: 'druid, wizard',
      damageDice: '2d10',
      concentration: true,
    });
  });

  it('rejects a level above 9', () => {
    const f = { ...(emptyForm('spell') as SpellForm), name: 'X', desc: 'x', level: '12' };
    expect(validateHomebrew(formToInput(f)).ok).toBe(false);
  });
});

describe('monster and feature', () => {
  it('converts a stat block and its actions', () => {
    const m: MonsterForm = {
      ...(emptyForm('monster') as MonsterForm),
      name: 'Mudling',
      cr: '0.5',
      ac: '12',
      hp: '13',
      hpDice: '3d8',
      str: '14',
      actions: [
        { name: 'Slam', desc: '+4 to hit, 1d6+2 bludgeoning.' },
        { name: '', desc: 'ignored' },
      ],
    };
    const r = validateHomebrew(formToInput(m));
    expect(r.ok && r.value.kind === 'monster' && r.value.data).toMatchObject({
      cr: 0.5,
      ac: 12,
      hp: 13,
      hpDice: '3d8',
      stats: { str: 14, dex: 10 },
      speed: { walk: '30 ft.' },
      actions: [{ name: 'Slam' }],
    });
    const back = formFromEntry(entryOf(formToInput(m))) as MonsterForm;
    expect(back).toMatchObject({
      cr: '0.5',
      hpDice: '3d8',
      str: '14',
      actions: [{ name: 'Slam' }],
    });
  });

  it('a feature with a resource and a modifier', () => {
    const f = {
      ...emptyForm('feature'),
      name: 'Stone Skin',
      kind: 'feature' as const,
      modifiers: [{ target: 'ac', value: '1', label: '' }],
      resourceOn: true,
      resourceName: 'Stone Skin',
      resourceMax: '3',
      resourceReset: 'short' as const,
    };
    const r = validateHomebrew(formToInput(f));
    expect(r.ok && r.value.kind === 'feature' && r.value.data).toMatchObject({
      resource: { name: 'Stone Skin', max: 3, resetOn: 'short' },
      modifiers: [{ target: 'ac', value: 1 }],
    });
    expect(validateHomebrew(formToInput({ ...f, resourceMax: '0' })).ok).toBe(false);
  });
});
