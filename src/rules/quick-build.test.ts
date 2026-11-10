import { STANDARD_ARRAY } from './point-buy';
import {
  abilityPriority,
  averageStartingGold,
  CLASS_ABILITY_PRIORITY,
  needsSubclassAtLevel1,
  quickAbilities,
} from './quick-build';
import { level1SpellPicks } from './spell-limits';

describe('quick build and spell picks', () => {
  it('places the standard array for every class, using each score once', () => {
    for (const cls of Object.keys(CLASS_ABILITY_PRIORITY)) {
      const scores = quickAbilities(cls);
      expect(Object.values(scores).sort((a, b) => b - a)).toEqual([...STANDARD_ARRAY]);
    }
    expect(quickAbilities('wizard')).toMatchObject({ int: 15, con: 14, dex: 13 });
    expect(quickAbilities('fighter')).toMatchObject({ str: 15, con: 14, dex: 13 });
    expect(abilityPriority('unknown-class')).toHaveLength(6);
  });

  it('knows which classes pick a subclass at level 1', () => {
    expect(['cleric', 'sorcerer', 'warlock'].every(needsSubclassAtLevel1)).toBe(true);
    expect(needsSubclassAtLevel1('wizard')).toBe(false);
  });

  it('computes average starting gold', () => {
    expect(averageStartingGold('fighter')).toBe(125); // 5d4 x 10
    expect(averageStartingGold('monk')).toBe(12); // 5d4
    expect(averageStartingGold('nope')).toBe(0);
  });

  it('sets level 1 spell picks by caster style', () => {
    const base = { slots: 2, abilityMod: 3 };
    expect(
      level1SpellPicks({ ...base, classIndex: 'sorcerer', cantripsKnown: 4, spellsKnown: 2 }),
    ).toEqual({ style: 'known', cantrips: 4, spells: 2 });
    expect(
      level1SpellPicks({ ...base, classIndex: 'cleric', cantripsKnown: 3, spellsKnown: null }),
    ).toEqual({ style: 'prepared', cantrips: 3, spells: 4 });
    expect(
      level1SpellPicks({
        ...base,
        abilityMod: -1,
        classIndex: 'druid',
        cantripsKnown: 2,
        spellsKnown: null,
      }).spells,
    ).toBe(1);
    expect(
      level1SpellPicks({ ...base, classIndex: 'wizard', cantripsKnown: 3, spellsKnown: null }),
    ).toEqual({ style: 'spellbook', cantrips: 3, spells: 6 });
    expect(
      level1SpellPicks({
        ...base,
        slots: 0,
        classIndex: 'paladin',
        cantripsKnown: 0,
        spellsKnown: null,
      }),
    ).toEqual({ style: 'prepared', cantrips: 0, spells: 0 });
    expect(
      level1SpellPicks({ ...base, classIndex: 'fighter', cantripsKnown: 0, spellsKnown: null })
        .style,
    ).toBeNull();
  });
});
