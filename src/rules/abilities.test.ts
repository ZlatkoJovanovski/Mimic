import { abilityModifier, proficiencyBonus } from './abilities';

describe('abilityModifier', () => {
  it.each([
    [1, -5],
    [8, -1],
    [10, 0],
    [11, 0],
    [15, 2],
    [20, 5],
  ])('score %i -> %i', (score, mod) => {
    expect(abilityModifier(score)).toBe(mod);
  });
});

describe('proficiencyBonus', () => {
  it.each([
    [1, 2],
    [4, 2],
    [5, 3],
    [9, 4],
    [17, 6],
    [20, 6],
  ])('level %i -> +%i', (level, bonus) => {
    expect(proficiencyBonus(level)).toBe(bonus);
  });
  it('rejects invalid levels', () => {
    expect(() => proficiencyBonus(0)).toThrow(RangeError);
  });
});
