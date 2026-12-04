import {
  isWeaponProficient,
  unarmedStrike,
  weaponAttack,
  type AttackInput,
  type WeaponInfo,
} from './attacks';
import type { Modifier } from './modifiers';

const mods = { str: 3, dex: 2, con: 1, int: 0, wis: 0, cha: 0 };

const longsword: WeaponInfo = {
  category: 'Martial',
  melee: true,
  damage: { dice: '1d8', type: 'slashing' },
  twoHandedDamage: { dice: '1d10', type: 'slashing' },
  range: { normal: 5, long: null },
  properties: ['versatile'],
};
const rapier: WeaponInfo = {
  ...longsword,
  damage: { dice: '1d8', type: 'piercing' },
  twoHandedDamage: null,
  properties: ['finesse'],
};
const longbow: WeaponInfo = {
  category: 'Martial',
  melee: false,
  damage: { dice: '1d8', type: 'piercing' },
  twoHandedDamage: null,
  range: { normal: 150, long: 600 },
  properties: ['ammunition', 'heavy', 'two-handed'],
};
const greatsword: WeaponInfo = {
  ...longsword,
  damage: { dice: '2d6', type: 'slashing' },
  twoHandedDamage: null,
  properties: ['heavy', 'two-handed'],
};

const attack = (over: Partial<AttackInput> = {}) =>
  weaponAttack({
    name: 'Longsword',
    itemIndex: 'longsword',
    weapon: longsword,
    abilityMods: mods,
    proficiencyBonus: 2,
    weaponProficiencies: ['simple-weapons', 'martial-weapons'],
    modifiers: [],
    equippedWeaponCount: 1,
    ...over,
  });

const archery: Modifier = {
  target: 'attack',
  op: 'add',
  value: 2,
  label: 'Fighting Style: Archery',
  appliesTo: 'ranged',
};
const dueling: Modifier = {
  target: 'damage',
  op: 'add',
  value: 2,
  label: 'Fighting Style: Dueling',
  appliesTo: 'dueling',
};

describe('weapon proficiency', () => {
  it('matches by category or by weapon name', () => {
    expect(isWeaponProficient('longsword', 'Martial', ['martial-weapons'])).toBe(true);
    expect(isWeaponProficient('club', 'Simple', ['martial-weapons'])).toBe(false);
    expect(isWeaponProficient('dagger', 'Simple', ['daggers'])).toBe(true);
    expect(isWeaponProficient('crossbow-light', 'Simple', ['crossbows-light'])).toBe(true);
    expect(isWeaponProficient('handaxe', 'Simple', ['handaxes'])).toBe(true);
    expect(isWeaponProficient('longsword', 'Martial', ['shortswords'])).toBe(false);
  });
});

describe('weapon attacks', () => {
  it('uses Strength for melee weapons and adds proficiency', () => {
    const a = attack();
    expect(a).toMatchObject({
      ability: 'str',
      proficient: true,
      damageDice: '1d8',
      damageType: 'slashing',
      versatileDice: '1d10',
      range: '5 ft.',
    });
    expect(a.attackBonus.value).toBe(5); // Str +3, proficiency +2
    expect(a.damageBonus.value).toBe(3);
  });

  it('is not proficient without the right training', () => {
    const a = attack({ weaponProficiencies: ['simple-weapons'] });
    expect(a.proficient).toBe(false);
    expect(a.attackBonus.value).toBe(3);
  });

  it('uses the better of Strength and Dexterity for finesse weapons', () => {
    expect(attack({ weapon: rapier, itemIndex: 'rapier' }).ability).toBe('str'); // Str +3 beats Dex +2
    expect(
      attack({ weapon: rapier, itemIndex: 'rapier', abilityMods: { ...mods, dex: 4 } }).ability,
    ).toBe('dex');
    expect(
      attack({ weapon: rapier, itemIndex: 'rapier', abilityMods: { ...mods, dex: 3 } }).ability,
    ).toBe('dex'); // ties go to Dex
  });

  it('uses Dexterity for ranged weapons and shows the range', () => {
    const a = attack({ weapon: longbow, itemIndex: 'longbow', name: 'Longbow' });
    expect(a).toMatchObject({ ability: 'dex', ranged: true, range: '150/600 ft.' });
    expect(a.attackBonus.value).toBe(4); // Dex +2, proficiency +2
  });

  it('Archery adds +2 to ranged attacks only', () => {
    expect(
      attack({ weapon: longbow, itemIndex: 'longbow', modifiers: [archery] }).attackBonus.value,
    ).toBe(6);
    const melee = attack({ modifiers: [archery] });
    expect(melee.attackBonus.value).toBe(5);
  });

  it('Dueling adds +2 damage to a one-handed melee weapon when it is the only weapon', () => {
    const one = attack({ modifiers: [dueling] });
    expect(one.damageBonus.value).toBe(5);
    expect(one.damageBonus.breakdown).toContainEqual({
      label: 'Fighting Style: Dueling',
      value: 2,
    });
    expect(attack({ modifiers: [dueling], equippedWeaponCount: 2 }).damageBonus.value).toBe(3);
    expect(
      attack({ weapon: greatsword, itemIndex: 'greatsword', modifiers: [dueling] }).damageBonus
        .value,
    ).toBe(3);
    expect(
      attack({ weapon: longbow, itemIndex: 'longbow', modifiers: [dueling] }).damageBonus.value,
    ).toBe(2);
  });

  it('applies unconditional modifiers to every attack', () => {
    const plusOne: Modifier[] = [
      { target: 'attack', op: 'add', value: 1, label: '+1 weapon' },
      { target: 'damage', op: 'add', value: 1, label: '+1 weapon' },
    ];
    const a = attack({ modifiers: plusOne });
    expect([a.attackBonus.value, a.damageBonus.value]).toEqual([6, 4]);
  });

  it('copes with a weapon that has no damage entry or range', () => {
    const odd: WeaponInfo = {
      ...longsword,
      damage: null,
      range: { normal: null, long: null },
      properties: [],
    };
    expect(attack({ weapon: odd })).toMatchObject({
      damageDice: '1',
      range: '5 ft.',
      versatileDice: null,
    });
  });

  it('thrown melee weapons count as ranged for display', () => {
    const javelin: WeaponInfo = {
      ...longsword,
      properties: ['thrown'],
      range: { normal: 30, long: 120 },
      twoHandedDamage: null,
    };
    expect(attack({ weapon: javelin, itemIndex: 'javelin' })).toMatchObject({
      ranged: true,
      ability: 'str',
      range: '30/120 ft.',
    });
  });
});

describe('unarmed strike', () => {
  it('is 1 + Strength damage with proficiency', () => {
    const u = unarmedStrike(3, 2);
    expect(u).toMatchObject({
      name: 'Unarmed strike',
      damageDice: '1',
      damageType: 'bludgeoning',
      proficient: true,
    });
    expect(u.attackBonus.value).toBe(5);
    expect(u.damageBonus.value).toBe(3);
  });

  it('takes general melee bonuses but not ranged-only ones', () => {
    expect(unarmedStrike(3, 2, [archery]).attackBonus.value).toBe(5);
    expect(
      unarmedStrike(3, 2, [
        { target: 'attack', op: 'add', value: 1, label: 'Ring', appliesTo: 'melee' },
      ]).attackBonus.value,
    ).toBe(6);
  });
});

describe('bonus dice', () => {
  const aura: Modifier = { target: 'damage', op: 'add', value: 0, label: 'Aura', dice: '1d4' };
  const bless: Modifier = { target: 'attack', op: 'add', value: 0, label: 'Bless', dice: '1d4' };

  it('keeps dice bonuses out of the flat numbers and lists them to roll', () => {
    const a = attack({ modifiers: [aura, bless] });
    expect(a.damageBonus.value).toBe(3);
    expect(a.attackBonus.value).toBe(5);
    expect(a.damageBonusDice).toEqual([{ label: 'Aura', dice: '1d4' }]);
    expect(a.attackBonusDice).toEqual([{ label: 'Bless', dice: '1d4' }]);
  });

  it('ignores switched-off dice bonuses', () => {
    expect(attack({ modifiers: [{ ...aura, active: false }] }).damageBonusDice).toEqual([]);
  });

  it('also applies to an unarmed strike', () => {
    expect(unarmedStrike(3, 2, [aura]).damageBonusDice).toHaveLength(1);
  });
});

describe('two-handed versatile weapons', () => {
  it('has two-handed numbers without the Dueling bonus', () => {
    const a = attack({ modifiers: [dueling] });
    expect(a.versatileDice).toBe('1d10');
    expect(a.damageBonus.value).toBe(5); // Str 3 + Dueling 2
    expect(a.twoHanded?.damageBonus.value).toBe(3);
  });

  it('is null for a weapon that is not versatile', () => {
    expect(attack({ weapon: rapier }).twoHanded).toBeNull();
    expect(attack({ weapon: greatsword }).twoHanded).toBeNull();
  });
});
