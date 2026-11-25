/** @jest-environment node */
import { loadLevelUpInput } from '@/features/sheet/level-up-data';
import { createTestSrdDb } from '@/test/srd-db';

import type { CharacterSnapshot } from './character/types';
import {
  appendHpRoll,
  asiLevelsFor,
  isAsiLevel,
  levelHpGain,
  multiclassBlockers,
  planLevelUp,
  SUBCLASS_LEVEL,
  validateAsi,
} from './level-up';

const { db, close } = createTestSrdDb();
afterAll(close);

type Scores = Parameters<typeof loadLevelUpInput>[2];
const scores = (over: Partial<Scores> = {}): Scores => ({
  str: 16,
  dex: 12,
  con: 14,
  int: 12,
  wis: 10,
  cha: 8,
  ...over,
});

const snapshot = (classes: CharacterSnapshot['classes']): CharacterSnapshot => ({
  name: 'X',
  raceIndex: null,
  subraceIndex: null,
  backgroundIndex: null,
  customBackground: null,
  abilities: { str: 16, dex: 12, con: 14, int: 12, wis: 10, cha: 8 },
  classes,
  choices: {},
  proficiencies: [],
  modifiers: [],
  inventory: [],
  coins: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 },
  hp: { current: 1, temp: 0, maxOverride: null },
  xp: 0,
  settings: { encumbranceVariant: 'standard', coinWeight: false },
});

const plan = (classes: CharacterSnapshot['classes'], target: string, s: Scores = scores()) =>
  planLevelUp(loadLevelUpInput(db, snapshot(classes), s, target));

const fighter = (level: number, subclass: string | null = null) => ({
  classIndex: 'fighter',
  subclassIndex: subclass,
  level,
  hpRolls: [],
});

describe('ASI levels', () => {
  it('uses the standard levels, with extra ones for fighters and rogues', () => {
    expect(asiLevelsFor('wizard')).toEqual([4, 8, 12, 16, 19]);
    expect(asiLevelsFor('fighter')).toEqual([4, 6, 8, 12, 14, 16, 19]);
    expect(asiLevelsFor('rogue')).toEqual([4, 8, 10, 12, 16, 19]);
    expect(isAsiLevel('fighter', 6)).toBe(true);
    expect(isAsiLevel('wizard', 6)).toBe(false);
  });

  it('knows each class subclass level', () => {
    expect(SUBCLASS_LEVEL).toMatchObject({ cleric: 1, wizard: 2, fighter: 3, druid: 2 });
  });
});

describe('planLevelUp: skills for a new class', () => {
  const cls = (classIndex: string, level: number) => ({
    classIndex,
    subclassIndex: null,
    level,
    hpRolls: [],
  });

  it('offers a skill choice to a character taking a first Rogue level', () => {
    const p = plan([cls('fighter', 3)], 'rogue');
    expect(p.skillChoices).toHaveLength(1);
    expect(p.skillChoices[0]!.choose).toBe(1);
    expect(p.skillChoices[0]!.from).toEqual(expect.arrayContaining(['skill-stealth']));
  });

  it('offers none for a class that gives no skill, or when continuing a class', () => {
    expect(plan([cls('rogue', 3)], 'rogue').skillChoices).toEqual([]);
    expect(plan([cls('rogue', 3)], 'fighter').skillChoices).toEqual([]);
  });
});

describe('planLevelUp: continuing a class', () => {
  it('a fighter going from 3 to 4 gets an Ability Score Improvement', () => {
    const p = plan([fighter(3, 'champion')], 'fighter');
    expect(p).toMatchObject({
      newClassLevel: 4,
      newTotalLevel: 4,
      isNewClass: false,
      asi: true,
      blockedReasons: [],
    });
    expect(p.subclass.required).toBe(false);
    expect(p.hp).toEqual({ hitDie: 10, average: 6 });
  });

  it('fighters also improve at 6 and 14; wizards do not at 6', () => {
    expect(plan([fighter(5)], 'fighter').asi).toBe(true);
    expect(plan([fighter(4)], 'fighter').asi).toBe(false);
    expect(
      plan([{ classIndex: 'wizard', subclassIndex: 'evocation', level: 5, hpRolls: [] }], 'wizard')
        .asi,
    ).toBe(false);
  });

  it('asks for a subclass at the class level, only when none is chosen', () => {
    const p = plan([fighter(2)], 'fighter');
    expect(p.newClassLevel).toBe(3);
    expect(p.subclass).toEqual({ required: true, options: ['champion'] });
    expect(plan([fighter(2, 'champion')], 'fighter').subclass.required).toBe(false);
    expect(
      plan([{ classIndex: 'wizard', subclassIndex: null, level: 1, hpRolls: [] }], 'wizard')
        .subclass.required,
    ).toBe(true);
  });

  it('lists the features gained at the new level', () => {
    const p = plan([fighter(4, 'champion')], 'fighter');
    expect(p.newClassLevel).toBe(5);
    expect(p.features).toContain('extra-attack-1');
  });

  it('counts new cantrips and spells for casters', () => {
    // Wizard 3 -> 4 gains a cantrip. Sorcerer 1 -> 2 gains a spell known.
    expect(
      plan([{ classIndex: 'wizard', subclassIndex: 'evocation', level: 3, hpRolls: [] }], 'wizard')
        .cantripsGained,
    ).toBe(1);
    expect(
      plan(
        [{ classIndex: 'sorcerer', subclassIndex: 'draconic', level: 1, hpRolls: [] }],
        'sorcerer',
      ).spellsGained,
    ).toBe(1);
    expect(plan([fighter(3, 'champion')], 'fighter')).toMatchObject({
      cantripsGained: 0,
      spellsGained: 0,
    });
  });
});

describe('planLevelUp: limits', () => {
  it('blocks levels beyond 20', () => {
    const p = plan([fighter(20, 'champion')], 'fighter');
    expect(p.blockedReasons).toContain('Characters cannot go above level 20.');
    expect(
      plan(
        [fighter(10), { classIndex: 'rogue', subclassIndex: null, level: 10, hpRolls: [] }],
        'rogue',
      ).blockedReasons,
    ).toContain('Characters cannot go above level 20.');
  });

  it('blocks an unknown class', () => {
    expect(plan([fighter(3)], 'artificer').blockedReasons).toContain(
      'That class is not available.',
    );
  });
});

describe('multiclassing', () => {
  it('blocks adding a wizard level to a fighter with Intelligence 12, and says why', () => {
    const p = plan([fighter(3, 'champion')], 'wizard', scores({ int: 12 }));
    expect(p.isNewClass).toBe(true);
    expect(p.blockedReasons).toEqual(['Wizard needs Intelligence 13 to multiclass.']);
  });

  it('allows it once Intelligence is 13', () => {
    const p = plan([fighter(3, 'champion')], 'wizard', scores({ int: 13 }));
    expect(p.blockedReasons).toEqual([]);
    expect(p).toMatchObject({ newClassLevel: 1, newTotalLevel: 4, proficienciesGained: [] });
  });

  it('a wizard needs Strength or Dexterity 13 to add fighter levels', () => {
    const wizard = [{ classIndex: 'wizard', subclassIndex: 'evocation', level: 3, hpRolls: [] }];
    const p = plan(wizard, 'fighter', scores({ int: 14, str: 10, dex: 12 }));
    expect(p.blockedReasons).toEqual(['Fighter needs Strength 13 or Dexterity 13 to multiclass.']);
    expect(plan(wizard, 'fighter', scores({ int: 14, str: 10, dex: 13 })).blockedReasons).toEqual(
      [],
    );
  });

  it('both the current class and the new class must be met, and each is reported once', () => {
    const wizard = [{ classIndex: 'wizard', subclassIndex: 'evocation', level: 3, hpRolls: [] }];
    const p = plan(wizard, 'paladin', scores({ int: 10, str: 12, cha: 12 }));
    expect(p.blockedReasons).toEqual([
      'Wizard needs Intelligence 13 to multiclass.',
      'Paladin needs Strength 13 and Charisma 13 to multiclass.',
    ]);
  });

  it('gives multiclass proficiencies for a first level in the new class only', () => {
    const wizard = [{ classIndex: 'wizard', subclassIndex: 'evocation', level: 3, hpRolls: [] }];
    const fresh = plan(wizard, 'fighter', scores({ int: 14, str: 14 }));
    expect(fresh.proficienciesGained).toEqual([
      'light-armor',
      'medium-armor',
      'shields',
      'simple-weapons',
      'martial-weapons',
    ]);
    const again = plan(
      [...wizard, { classIndex: 'fighter', subclassIndex: null, level: 1, hpRolls: [] }],
      'fighter',
      scores({ int: 14, str: 14 }),
    );
    expect(again.proficienciesGained).toEqual([]);
  });

  it('multiclassBlockers is empty when no requirement data exists', () => {
    expect(multiclassBlockers([], scores(), 'wizard', new Map())).toEqual([]);
  });
});

describe('hit points for a level', () => {
  it('appends rolls positionally, filling skipped levels with the average', () => {
    // Fighter (starting class) reaching level 4 with no recorded rolls: levels 2 and 3 become averages (6)
    expect(appendHpRoll([], 4, true, 10, 8)).toEqual([6, 6, 8]);
    // Level 2 for the starting class has no earlier rolls
    expect(appendHpRoll([], 2, true, 10, 7)).toEqual([7]);
    // A second class's first level is roll index 0
    expect(appendHpRoll([], 1, false, 6, 3)).toEqual([3]);
    expect(appendHpRoll([5], 3, false, 6, 2)).toEqual(
      [5, 4, 2].slice(0, 1).concat([4, 2]).slice(0, 3),
    );
  });

  it('keeps existing rolls and never grows beyond the expected length', () => {
    expect(appendHpRoll([9, 2], 4, true, 10, 5)).toEqual([9, 2, 5]);
    expect(appendHpRoll([9, 2, 7, 7], 4, true, 10, 5)).toEqual([9, 2, 5]);
  });

  it('gains at least 1 HP', () => {
    expect(levelHpGain(8, 2)).toBe(7);
    expect(levelHpGain(6, -3, 1)).toBe(1);
  });
});

describe('validateAsi', () => {
  it('accepts +2 to one ability or +1 to two', () => {
    expect(validateAsi(scores(), { str: 2 })).toBeNull();
    expect(validateAsi(scores(), { str: 1, dex: 1 })).toBeNull();
  });

  it('rejects the wrong total, bad amounts and scores above 20', () => {
    expect(validateAsi(scores(), { str: 1 })).toBe('Spend exactly 2 points.');
    expect(validateAsi(scores(), { str: 2, dex: 1 })).toBe('Spend exactly 2 points.');
    expect(validateAsi(scores(), { str: 3 })).toBe('Each increase is +1 or +2.');
    expect(validateAsi(scores({ str: 19 }), { str: 2 })).toBe('A score cannot go above 20.');
    expect(validateAsi(scores({ str: 19 }), { str: 1, dex: 1 })).toBeNull();
    expect(validateAsi(scores(), {})).toBe('Spend exactly 2 points.');
  });
});
