import { previewScores, racialBonuses } from './ability-preview';
import { emptyDraft, type RaceCreationData } from './draft';

const base: RaceCreationData = {
  index: 'dwarf',
  name: 'Dwarf',
  abilityBonuses: [{ ability: 'con', bonus: 2 }],
  abilityBonusChoice: null,
  languageChoice: null,
  subraces: [
    { index: 'hill-dwarf', name: 'Hill Dwarf', abilityBonuses: [{ ability: 'wis', bonus: 1 }] },
  ],
};

describe('racial bonuses', () => {
  it('is all zeros with no race', () => {
    expect(Object.values(racialBonuses(emptyDraft(), null)).every((v) => v === 0)).toBe(true);
  });

  it('adds fixed race and chosen subrace bonuses', () => {
    const b = racialBonuses({ ...emptyDraft(), subraceRef: 'srd:hill-dwarf' }, base);
    expect(b).toMatchObject({ con: 2, wis: 1, str: 0 });
    expect(racialBonuses(emptyDraft(), base)).toMatchObject({ con: 2, wis: 0 });
  });

  it('adds +1 for each chosen ability (half-elf style) and ignores unknown picks', () => {
    const halfElf: RaceCreationData = {
      ...base,
      abilityBonuses: [{ ability: 'cha', bonus: 2 }],
      subraces: [],
      abilityBonusChoice: { id: 'race:half-elf:ability', choose: 2, options: [] },
    };
    const draft = { ...emptyDraft(), choices: { 'race:half-elf:ability': ['dex', 'con', 'nope'] } };
    expect(racialBonuses(draft, halfElf)).toMatchObject({ cha: 2, dex: 1, con: 1 });
  });
});

describe('previewScores', () => {
  it('combines base scores and bonuses into totals and modifiers, capped at 20', () => {
    const draft = {
      ...emptyDraft(),
      subraceRef: 'srd:hill-dwarf',
      abilities: { str: 15, dex: 10, con: 19, int: 8, wis: 12, cha: 8 },
    };
    const p = previewScores(draft, base);
    expect(p.con).toEqual({ base: 19, bonus: 2, total: 20, modifier: 5 });
    expect(p.wis).toEqual({ base: 12, bonus: 1, total: 13, modifier: 1 });
    expect(p.str).toEqual({ base: 15, bonus: 0, total: 15, modifier: 2 });
  });
});
