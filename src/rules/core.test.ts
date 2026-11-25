import { armorClass, type ArmorInfo } from './armor-class';
import { canAfford, emptyPurse, exchange, formatPurse, fromCp, pay, toCp } from './currency';
import { carriedWeight, coinCount, encumbrance } from './encumbrance';
import { averageHpPerLevel, clampRoll, hitDicePool, hpGain, maxHp } from './hp';
import {
  canDecrease,
  canIncrease,
  defaultPointBuy,
  isStandardArray,
  pointBuyCostOf,
  POINT_BUY_BUDGET,
  validatePointBuy,
} from './point-buy';
import { proficiencyBonus, proficiencyContribution } from './proficiency';
import { savingThrow } from './saves';
import { checkBonus, passiveScore, SKILL_ABILITY, SKILL_INDEXES } from './skills';
import { derived } from './types';
import { levelForXp, xpForLevel, xpProgress } from './xp';

describe('derived()', () => {
  it('sums entries and drops zeros', () => {
    expect(
      derived([
        { label: 'a', value: 2 },
        { label: 'b', value: 0 },
        { label: 'c', value: -1 },
      ]),
    ).toEqual({
      value: 1,
      breakdown: [
        { label: 'a', value: 2 },
        { label: 'c', value: -1 },
      ],
    });
  });
  it('keeps one entry when everything is zero', () => {
    expect(
      derived([
        { label: 'a', value: 0 },
        { label: 'b', value: 0 },
      ]).breakdown,
    ).toEqual([{ label: 'a', value: 0 }]);
  });
});

describe('proficiency', () => {
  it.each([
    [1, 2],
    [4, 2],
    [5, 3],
    [8, 3],
    [9, 4],
    [13, 5],
    [17, 6],
    [20, 6],
  ])('level %i -> +%i', (level, bonus) => expect(proficiencyBonus(level)).toBe(bonus));

  it('rejects invalid levels', () => {
    expect(() => proficiencyBonus(0)).toThrow(RangeError);
    expect(() => proficiencyBonus(21)).toThrow(RangeError);
    expect(() => proficiencyBonus(2.5)).toThrow(RangeError);
  });

  it.each([
    ['none', 3, false, 0],
    ['none', 3, true, 1],
    ['none', 2, true, 1],
    ['none', 5, true, 2],
    ['proficient', 3, false, 3],
    ['expertise', 3, false, 6],
  ] as const)('%s at +%i (half=%s) -> %i', (level, pb, half, value) => {
    expect(proficiencyContribution(level, pb, half).value).toBe(value);
  });
});

describe('skills and checks', () => {
  it('maps all 18 skills to an ability', () => {
    expect(SKILL_INDEXES).toHaveLength(18);
    expect(SKILL_ABILITY['sleight-of-hand']).toBe('dex');
    expect(SKILL_ABILITY['animal-handling']).toBe('wis');
    expect(SKILL_ABILITY.athletics).toBe('str');
  });

  it('adds ability, proficiency and extra bonuses with a breakdown', () => {
    const r = checkBonus({
      ability: 'dex',
      abilityMod: 2,
      level: 'proficient',
      proficiencyBonus: 3,
      bonuses: [{ label: 'Cloak of Elvenkind', value: 1 }],
    });
    expect(r.value).toBe(6);
    expect(r.breakdown).toEqual([
      { label: 'Dexterity modifier', value: 2 },
      { label: 'Proficiency', value: 3 },
      { label: 'Cloak of Elvenkind', value: 1 },
    ]);
  });

  it('doubles proficiency for expertise and halves it (rounded down) for Jack of All Trades', () => {
    expect(
      checkBonus({ ability: 'dex', abilityMod: 2, level: 'expertise', proficiencyBonus: 3 }).value,
    ).toBe(8);
    const jack = checkBonus({
      ability: 'int',
      abilityMod: 1,
      level: 'none',
      proficiencyBonus: 3,
      halfProficiency: true,
    });
    expect(jack.value).toBe(2);
    expect(jack.breakdown.map((b) => b.label)).toContain('Half proficiency');
    // Proficient checks are unaffected by Jack of All Trades.
    expect(
      checkBonus({
        ability: 'int',
        abilityMod: 1,
        level: 'proficient',
        proficiencyBonus: 3,
        halfProficiency: true,
      }).value,
    ).toBe(4);
  });

  it('computes passive scores', () => {
    expect(passiveScore(4)).toBe(14);
    expect(passiveScore(4, 'advantage')).toBe(19);
    expect(passiveScore(4, 'disadvantage')).toBe(9);
  });
});

describe('saving throws', () => {
  it('adds proficiency only when proficient', () => {
    expect(
      savingThrow({ ability: 'wis', abilityMod: 1, proficient: false, proficiencyBonus: 3 }).value,
    ).toBe(1);
    const p = savingThrow({
      ability: 'wis',
      abilityMod: 1,
      proficient: true,
      proficiencyBonus: 3,
      bonuses: [{ label: 'Ring', value: 1 }],
    });
    expect(p.value).toBe(5);
    expect(p.breakdown[0]).toEqual({ label: 'Wisdom modifier', value: 1 });
  });
});

describe('point buy', () => {
  it('has the standard cost table', () => {
    expect([8, 9, 10, 11, 12, 13, 14, 15].map((s) => pointBuyCostOf(s))).toEqual([
      0, 1, 2, 3, 4, 5, 7, 9,
    ]);
    expect(pointBuyCostOf(7)).toBeUndefined();
    expect(pointBuyCostOf(16)).toBeUndefined();
  });

  it('accepts exactly 27 points and reports what is left', () => {
    expect(validatePointBuy(defaultPointBuy())).toMatchObject({
      valid: true,
      spent: 0,
      remaining: POINT_BUY_BUDGET,
    });
    expect(validatePointBuy({ str: 15, dex: 15, con: 15, int: 8, wis: 8, cha: 8 })).toMatchObject({
      valid: true,
      spent: 27,
      remaining: 0,
    });
    expect(
      validatePointBuy({ str: 13, dex: 13, con: 13, int: 12, wis: 12, cha: 12 }),
    ).toMatchObject({ valid: true, spent: 27 });
  });

  it('rejects over-budget sets and scores outside 8-15', () => {
    const over = validatePointBuy({ str: 15, dex: 15, con: 15, int: 10, wis: 8, cha: 8 });
    expect(over.valid).toBe(false);
    expect(over.errors.join(' ')).toMatch(/29/);
    const out = validatePointBuy({ str: 16, dex: 8, con: 8, int: 8, wis: 8, cha: 7 });
    expect(out.valid).toBe(false);
    expect(out.errors).toHaveLength(2);
  });

  it('knows when a score can change', () => {
    expect(canIncrease(13, 2)).toBe(true); // 13 -> 14 costs 2
    expect(canIncrease(13, 1)).toBe(false);
    expect(canIncrease(14, 2)).toBe(true); // 14 -> 15 costs 2
    expect(canIncrease(15, 27)).toBe(false);
    expect(canDecrease(8)).toBe(false);
    expect(canDecrease(9)).toBe(true);
    expect(canDecrease(15)).toBe(true);
    expect(canDecrease(16)).toBe(false);
  });

  it('recognises the standard array in any order', () => {
    expect(isStandardArray({ str: 8, dex: 14, con: 12, int: 15, wis: 10, cha: 13 })).toBe(true);
    expect(isStandardArray({ str: 8, dex: 14, con: 12, int: 15, wis: 10, cha: 14 })).toBe(false);
  });
});

describe('hit points', () => {
  it('rounds the average up', () => {
    expect([6, 8, 10, 12].map(averageHpPerLevel)).toEqual([4, 5, 6, 7]);
  });

  it('never gains less than 1 HP per level', () => {
    expect(hpGain(6, -3, 1)).toBe(1);
    expect(hpGain(8, 2)).toBe(7);
    expect(hpGain(8, 2, 8)).toBe(10);
  });

  it('level 1 is the maximum die plus Constitution', () => {
    expect(maxHp({ classes: [{ hitDie: 6, level: 1 }], conMod: 2 }).value).toBe(8);
  });

  it('uses the average for later levels', () => {
    // Wizard 3, Con +2: (6+2) + (4+2) + (4+2) = 20
    const r = maxHp({ classes: [{ hitDie: 6, level: 3 }], conMod: 2 });
    expect(r.value).toBe(20);
    // Fighter 5, Con +3: (10+3) + 4 x (6+3) = 49
    expect(maxHp({ classes: [{ hitDie: 10, level: 5 }], conMod: 3 }).value).toBe(49);
  });

  it('uses rolled dice when given and explains them', () => {
    // Fighter 3, Con +1, rolls 7 and 3: 11 + 8 + 4 = 23
    const r = maxHp({ classes: [{ hitDie: 10, level: 3, rolls: [7, 3] }], conMod: 1 });
    expect(r.value).toBe(23);
    expect(r.breakdown).toEqual([
      { label: 'Level 1 (d10 maximum) and later hit dice', value: 20 },
      { label: 'Constitution modifier x 3', value: 3 },
    ]);
  });

  it('applies the 1 HP minimum per level to rolled dice', () => {
    // Wizard 2, Con -3, roll 1: 3 + 1 = 4
    expect(maxHp({ classes: [{ hitDie: 6, level: 2, rolls: [1] }], conMod: -3 }).value).toBe(4);
  });

  it('handles multiclass: only the first class level is maximum', () => {
    // Fighter 2 + Wizard 1, Con +1: 11 + 7 + 5 = 23
    expect(
      maxHp({
        classes: [
          { hitDie: 10, level: 2 },
          { hitDie: 6, level: 1 },
        ],
        conMod: 1,
      }).value,
    ).toBe(23);
    // A second class's rolls start at its level 1.
    expect(
      maxHp({
        classes: [
          { hitDie: 10, level: 1 },
          { hitDie: 6, level: 2, rolls: [6, 2] },
        ],
        conMod: 0,
      }).value,
    ).toBe(10 + 6 + 2);
  });

  it('adds per-level bonuses such as Dwarven Toughness', () => {
    const r = maxHp({
      classes: [{ hitDie: 8, level: 3 }],
      conMod: 1,
      bonusPerLevel: [{ label: 'Dwarven Toughness', value: 1 }],
    });
    // (8+1) + 2 x (5+1) = 21, plus 3
    expect(r.value).toBe(24);
    expect(r.breakdown).toContainEqual({ label: 'Dwarven Toughness x 3', value: 3 });
  });

  it('supports manual overrides and flat bonuses, and never drops below 1', () => {
    expect(maxHp({ classes: [{ hitDie: 8, level: 5 }], conMod: 2, override: 40 })).toEqual({
      value: 40,
      breakdown: [{ label: 'Manual maximum', value: 40 }],
    });
    expect(
      maxHp({
        classes: [{ hitDie: 8, level: 1 }],
        conMod: 0,
        bonuses: [{ label: 'Item', value: 5 }],
      }).value,
    ).toBe(13);
    expect(
      maxHp({
        classes: [{ hitDie: 6, level: 1 }],
        conMod: 0,
        bonuses: [{ label: 'Curse', value: -100 }],
      }).value,
    ).toBe(1);
    expect(maxHp({ classes: [], conMod: 0 }).value).toBe(1);
    expect(maxHp({ classes: [{ hitDie: 6, level: 1 }], conMod: 0, override: 0 }).value).toBe(1);
  });

  it('pools hit dice by size', () => {
    expect(
      hitDicePool([
        { hitDie: 10, level: 3 },
        { hitDie: 6, level: 1 },
        { hitDie: 10, level: 2 },
      ]),
    ).toEqual([
      { die: 10, count: 5 },
      { die: 6, count: 1 },
    ]);
  });
});

describe('armor class', () => {
  const chainMail: ArmorInfo = {
    name: 'Chain Mail',
    category: 'Heavy',
    base: 16,
    dexBonus: false,
    maxBonus: null,
  };
  const studded: ArmorInfo = {
    name: 'Studded Leather',
    category: 'Light',
    base: 12,
    dexBonus: true,
    maxBonus: null,
  };
  const halfPlate: ArmorInfo = {
    name: 'Half Plate',
    category: 'Medium',
    base: 15,
    dexBonus: true,
    maxBonus: 2,
  };
  const base = { dexMod: 2, conMod: 0, wisMod: 0 };

  it('is 10 + Dex with no armor', () => {
    const r = armorClass(base);
    expect(r.value).toBe(12);
    expect(r.breakdown).toEqual([
      { label: 'Base (no armor)', value: 10 },
      { label: 'Dexterity modifier', value: 2 },
    ]);
  });

  it('ignores Dexterity for heavy armor', () => {
    expect(armorClass({ ...base, dexMod: 3, armor: chainMail }).value).toBe(16);
    expect(armorClass({ ...base, dexMod: -1, armor: chainMail }).value).toBe(16);
  });

  it('adds full Dexterity for light armor', () => {
    expect(armorClass({ ...base, dexMod: 4, armor: studded }).value).toBe(16);
  });

  it('caps Dexterity at +2 for medium armor but not penalties', () => {
    const high = armorClass({ ...base, dexMod: 4, armor: halfPlate });
    expect(high.value).toBe(17);
    expect(high.breakdown).toContainEqual({ label: 'Dexterity modifier (max +2)', value: 2 });
    expect(armorClass({ ...base, dexMod: 1, armor: halfPlate }).value).toBe(16);
    expect(armorClass({ ...base, dexMod: -1, armor: halfPlate }).value).toBe(14);
  });

  it('adds +2 for a shield', () => {
    expect(armorClass({ ...base, armor: chainMail, shield: true }).value).toBe(18);
    expect(armorClass({ ...base, shield: true }).value).toBe(14);
  });

  it('uses Barbarian Unarmored Defense, even with a shield, but not with armor', () => {
    const b = { dexMod: 2, conMod: 3, wisMod: 0, unarmored: ['barbarian' as const] };
    expect(armorClass(b).value).toBe(15);
    expect(armorClass({ ...b, shield: true }).value).toBe(17);
    expect(armorClass({ ...b, armor: studded }).value).toBe(14);
  });

  it('loses Monk Unarmored Defense when carrying a shield', () => {
    const m = { dexMod: 3, conMod: 0, wisMod: 3, unarmored: ['monk' as const] };
    expect(armorClass(m).value).toBe(16);
    const shielded = armorClass({ ...m, shield: true });
    expect(shielded.value).toBe(15); // 10 + Dex 3 + shield 2, no Wisdom
    expect(shielded.breakdown.map((b) => b.label)).not.toContain('Wisdom modifier');
    expect(armorClass({ ...m, armor: studded }).value).toBe(15); // 12 + Dex 3
  });

  it('uses Draconic Resilience (13 + Dex) and picks the best unarmored formula', () => {
    expect(
      armorClass({ dexMod: 2, conMod: 1, wisMod: 0, unarmored: ['draconic', 'barbarian'] }).value,
    ).toBe(15);
    expect(
      armorClass({ dexMod: 2, conMod: 4, wisMod: 0, unarmored: ['draconic', 'barbarian'] }).value,
    ).toBe(16);
  });

  it('adds labelled bonuses such as Defense', () => {
    const r = armorClass({
      ...base,
      armor: chainMail,
      bonuses: [{ label: 'Fighting Style: Defense', value: 1 }],
    });
    expect(r.value).toBe(17);
    expect(r.breakdown.at(-1)).toEqual({ label: 'Fighting Style: Defense', value: 1 });
  });
});

describe('encumbrance', () => {
  it('sums item and coin weight', () => {
    const items = [
      { weight: 5, quantity: 2 },
      { weight: 3, quantity: 1 },
      { weight: null, quantity: 4 },
    ];
    expect(carriedWeight(items)).toBe(13);
    expect(carriedWeight(items, { gp: 100 }, false)).toBe(13);
    expect(carriedWeight(items, { gp: 100 }, true)).toBe(15);
    expect(carriedWeight([{ weight: 0.1, quantity: 3 }])).toBe(0.3);
    expect(coinCount({ cp: 1, sp: 2, ep: 3, gp: 4, pp: 5 })).toBe(15);
    expect(coinCount({})).toBe(0);
  });

  it('computes capacity and thresholds from Strength', () => {
    const r = encumbrance({ strength: 10, weight: 0, variant: 'variant' });
    expect(r).toMatchObject({
      capacity: 150,
      encumberedAt: 50,
      heavilyEncumberedAt: 100,
      liftLimit: 300,
    });
  });

  it('never encumbers when off', () => {
    expect(encumbrance({ strength: 8, weight: 999, variant: 'off' })).toMatchObject({
      status: 'none',
      speedPenalty: 0,
    });
  });

  it('standard rules only care about the capacity limit', () => {
    expect(encumbrance({ strength: 10, weight: 150, variant: 'standard' }).status).toBe('none');
    expect(encumbrance({ strength: 10, weight: 151, variant: 'standard' })).toMatchObject({
      status: 'overloaded',
      speedPenalty: 0,
      speedLimit: 5, // you can still push, drag or lift (up to 2x capacity) at 5 ft speed
      disadvantage: false,
    });
  });

  it('variant rules step through encumbered and heavily encumbered', () => {
    const at = (weight: number) => encumbrance({ strength: 10, weight, variant: 'variant' });
    expect(at(50)).toMatchObject({ status: 'none', speedPenalty: 0 });
    expect(at(51)).toMatchObject({ status: 'encumbered', speedPenalty: 10, disadvantage: false });
    expect(at(100)).toMatchObject({ status: 'encumbered' });
    expect(at(101)).toMatchObject({
      status: 'heavily-encumbered',
      speedPenalty: 20,
      disadvantage: true,
    });
    expect(at(151).status).toBe('overloaded');
  });

  it('scales capacity by size', () => {
    expect(
      encumbrance({ strength: 10, weight: 0, variant: 'standard', size: 'Large' }).capacity,
    ).toBe(300);
    expect(
      encumbrance({ strength: 10, weight: 0, variant: 'standard', size: 'tiny' }).capacity,
    ).toBe(75);
    expect(
      encumbrance({ strength: 10, weight: 0, variant: 'standard', size: 'weird' }).capacity,
    ).toBe(150);
  });
});

describe('currency', () => {
  it('converts to copper and back with the fewest coins', () => {
    expect(toCp({ pp: 1, gp: 2, sp: 3, cp: 4 })).toBe(1234);
    expect(fromCp(1234)).toEqual({ pp: 1, gp: 2, ep: 0, sp: 3, cp: 4 });
    expect(fromCp(150)).toEqual({ pp: 0, gp: 1, ep: 0, sp: 5, cp: 0 });
    expect(fromCp(150, { useElectrum: true })).toEqual({ pp: 0, gp: 1, ep: 1, sp: 0, cp: 0 });
    expect(fromCp(-5)).toEqual(emptyPurse());
  });

  it('checks affordability', () => {
    expect(canAfford({ gp: 1 }, 100)).toBe(true);
    expect(canAfford({ gp: 1 }, 101)).toBe(false);
  });

  it('pays exactly, with change, and refuses when too poor', () => {
    expect(pay({ ...emptyPurse(), gp: 1 }, 100)).toEqual(emptyPurse());
    expect(pay({ ...emptyPurse(), gp: 1 }, 1)).toEqual({ ...emptyPurse(), sp: 9, cp: 9 });
    expect(pay({ ...emptyPurse(), gp: 5, sp: 3, cp: 2 }, 250)).toEqual({
      ...emptyPurse(),
      gp: 2,
      sp: 8,
      cp: 2,
    });
    expect(pay({ ...emptyPurse(), gp: 1 }, 101)).toBeNull();
    expect(pay({ ...emptyPurse(), gp: 1 }, -1)).toBeNull();
  });

  it('exchanges coins only at exact rates', () => {
    const p = { ...emptyPurse(), gp: 5, sp: 10 };
    expect(exchange(p, 'gp', 'sp', 3)).toEqual({ ...emptyPurse(), gp: 2, sp: 40 });
    expect(exchange(p, 'sp', 'gp', 10)).toEqual({ ...emptyPurse(), gp: 6, sp: 0 });
    expect(exchange(p, 'sp', 'gp', 5)).toBeNull();
    expect(exchange(p, 'gp', 'sp', 6)).toBeNull();
    expect(exchange(p, 'gp', 'sp', 0)).toBeNull();
  });

  it('formats a purse', () => {
    expect(formatPurse({ pp: 1, gp: 3, cp: 4 })).toBe('1 pp, 3 gp, 4 cp');
    expect(formatPurse(emptyPurse())).toBe('0 cp');
  });
});

describe('experience points', () => {
  it.each([
    [0, 1],
    [299, 1],
    [300, 2],
    [899, 2],
    [900, 3],
    [6500, 5],
    [354999, 19],
    [355000, 20],
    [10_000_000, 20],
  ])('%i XP is level %i', (xp, level) => expect(levelForXp(xp)).toBe(level));

  it('gives thresholds and rejects bad levels', () => {
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(5)).toBe(6500);
    expect(xpForLevel(20)).toBe(355000);
    expect(() => xpForLevel(0)).toThrow(RangeError);
    expect(() => xpForLevel(21)).toThrow(RangeError);
  });

  it('reports progress inside a level', () => {
    expect(xpProgress(150)).toEqual({ level: 1, toNext: 150, fraction: 0.5 });
    expect(xpProgress(300)).toMatchObject({ level: 2, toNext: 600 });
    expect(xpProgress(400_000)).toEqual({ level: 20, toNext: null, fraction: 1 });
  });
});

describe('recorded hit point rolls', () => {
  it('stay between 1 and the size of the die', () => {
    expect(clampRoll(undefined, 8)).toBe(averageHpPerLevel(8));
    expect(clampRoll(0, 8)).toBe(1);
    expect(clampRoll(-3, 8)).toBe(1);
    expect(clampRoll(12, 8)).toBe(8);
    expect(clampRoll(5, 8)).toBe(5);
  });
});
