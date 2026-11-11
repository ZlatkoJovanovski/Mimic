import {
  homebrewInputSchema,
  homebrewRef,
  MODIFIER_TARGET,
  parseHomebrewData,
  type HomebrewInput,
} from './homebrew';

const shield: HomebrewInput = {
  kind: 'item',
  name: '  Shield +1  ',
  data: {
    category: 'armor',
    weight: 6,
    costCp: 1000,
    armor: { category: 'Shield', base: 2, dexBonus: false, maxBonus: null, strMinimum: 0 },
    magic: { rarity: 'uncommon', requiresAttunement: false },
    modifiers: [{ target: 'ac', op: 'add', value: 1, label: 'Shield +1' }],
  },
};

describe('homebrew schemas', () => {
  it('accepts a +1 shield and trims the name', () => {
    const r = homebrewInputSchema.parse(shield);
    expect(r.name).toBe('Shield +1');
    expect(r.kind === 'item' && r.data.armor?.base).toBe(2);
    expect(r.kind === 'item' && r.data.modifiers[0]).toMatchObject({ target: 'ac', value: 1 });
  });

  it('fills defaults for a minimal entry of each kind', () => {
    const item = homebrewInputSchema.parse({ kind: 'item', name: 'Lantern', data: {} });
    expect(item.data).toMatchObject({ category: 'adventuring-gear', weight: null, modifiers: [] });
    const spell = homebrewInputSchema.parse({
      kind: 'spell',
      name: 'Glow',
      data: { level: 0, desc: 'A soft light.' },
    });
    expect(spell.data).toMatchObject({
      castingTime: '1 action',
      concentration: false,
      components: [],
    });
    const monster = homebrewInputSchema.parse({ kind: 'monster', name: 'Blob', data: {} });
    expect(monster.data).toMatchObject({ ac: 10, hp: 1, speed: { walk: '30 ft.' } });
    expect(monster.data).toMatchObject({ stats: { str: 10, cha: 10 } });
    const feature = homebrewInputSchema.parse({ kind: 'feature', name: 'Grit', data: {} });
    expect(feature.data).toMatchObject({ modifiers: [], resource: null });
    const condition = homebrewInputSchema.parse({
      kind: 'condition',
      name: 'Dazzled',
      data: { desc: 'Cannot see far.' },
    });
    expect(condition.data.desc).toBe('Cannot see far.');
  });

  it('survives a JSON round trip unchanged', () => {
    const once = homebrewInputSchema.parse(shield);
    const twice = homebrewInputSchema.parse(JSON.parse(JSON.stringify(once)));
    expect(twice).toEqual(once);
  });

  it('rejects bad input with a useful path', () => {
    const bad = (input: unknown) => homebrewInputSchema.safeParse(input);
    expect(bad({ kind: 'item', name: '', data: {} }).success).toBe(false);
    expect(bad({ kind: 'item', name: 'x'.repeat(81), data: {} }).success).toBe(false);
    expect(bad({ kind: 'spell', name: 'S', data: { level: 10, desc: 'x' } }).success).toBe(false);
    expect(bad({ kind: 'spell', name: 'S', data: { level: 1 } }).success).toBe(false);
    expect(bad({ kind: 'dragon', name: 'D', data: {} }).success).toBe(false);
    expect(
      bad({ kind: 'item', name: 'I', data: { modifiers: [{ target: 'luck', value: 1 }] } }).success,
    ).toBe(false);
    expect(
      bad({ kind: 'item', name: 'I', data: { modifiers: [{ target: 'ac', value: 1.5 }] } }).success,
    ).toBe(false);
    expect(
      bad({
        kind: 'item',
        name: 'I',
        data: { weapon: { category: 'Simple', damage: { dice: 'lots', type: 'fire' } } },
      }).success,
    ).toBe(false);
    expect(bad({ kind: 'monster', name: 'M', data: { hp: 0 } }).success).toBe(false);
    expect(bad({ kind: 'monster', name: 'M', data: { hpDice: '7d' } }).success).toBe(false);
    expect(
      bad({
        kind: 'monster',
        name: 'M',
        data: { stats: { str: 0, dex: 1, con: 1, int: 1, wis: 1, cha: 1 } },
      }).success,
    ).toBe(false);
    expect(
      bad({ kind: 'feature', name: 'F', data: { resource: { name: 'Uses', max: 0 } } }).success,
    ).toBe(false);
  });

  it('accepts a weapon with valid damage dice', () => {
    const r = homebrewInputSchema.parse({
      kind: 'item',
      name: 'Flame Tongue',
      data: {
        category: 'weapon',
        weapon: {
          category: 'Martial',
          damage: { dice: '1d8', type: 'slashing' },
          twoHandedDamage: { dice: '1d10', type: 'slashing' },
          properties: ['versatile'],
        },
      },
    });
    expect(r.kind === 'item' && r.data.weapon?.range).toEqual({ normal: null, long: null });
  });
});

describe('modifier targets', () => {
  it('accepts every target the rules engine uses', () => {
    for (const t of [
      'ac',
      'speed',
      'initiative',
      'hp_max',
      'attack',
      'damage',
      'spell_dc',
      'spell_attack',
      'save:all',
      'save:wis',
      'ability:str',
      'check:dex',
      'skill:stealth',
      'skill:sleight-of-hand',
      'passive:perception',
    ]) {
      expect(MODIFIER_TARGET.test(t)).toBe(true);
    }
  });
  it('rejects anything else', () => {
    for (const t of ['', 'AC', 'save:xyz', 'skill:', 'skill:Stealth', 'ac ', 'luck']) {
      expect(MODIFIER_TARGET.test(t)).toBe(false);
    }
  });
});

describe('parseHomebrewData', () => {
  it('returns parsed data, or null when it no longer fits', () => {
    expect(parseHomebrewData('condition', { desc: 'x' })).toEqual({ desc: 'x' });
    expect(parseHomebrewData('condition', { desc: '' })).toBeNull();
    expect(parseHomebrewData('spell', { nonsense: true })).toBeNull();
    expect(parseHomebrewData('item', null)).toBeNull();
  });

  it('builds hb references', () => {
    expect(homebrewRef('abc')).toBe('hb:abc');
  });
});
