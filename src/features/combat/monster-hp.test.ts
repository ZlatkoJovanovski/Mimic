import type { Rng } from '@/rules/dice/types';

import { monsterHitPoints } from './monster-hp';

const max: Rng = { nextInt: (n) => n - 1 };
const min: Rng = { nextInt: () => 0 };

describe('monsterHitPoints', () => {
  const goblin = { hp: 7, hpDice: '2d6' };
  const ogre = { hp: 59, hpDice: '7d10+21' };

  it('uses the listed average by default', () => {
    expect(monsterHitPoints(goblin, 'average', max)).toBe(7);
    expect(monsterHitPoints(ogre, 'average', max)).toBe(59);
  });

  it('rolls the hit dice, including the flat bonus', () => {
    expect(monsterHitPoints(goblin, 'roll', min)).toBe(2);
    expect(monsterHitPoints(goblin, 'roll', max)).toBe(12);
    expect(monsterHitPoints(ogre, 'roll', max)).toBe(70 + 21);
    expect(monsterHitPoints(ogre, 'roll', min)).toBe(7 + 21);
  });

  it('falls back to the average when the dice are missing or unreadable', () => {
    expect(monsterHitPoints({ hp: 10, hpDice: null }, 'roll', max)).toBe(10);
    expect(monsterHitPoints({ hp: 10, hpDice: 'lots' }, 'roll', max)).toBe(10);
    expect(monsterHitPoints({ hp: 10, hpDice: '7 d 10 + 21' }, 'roll', min)).toBe(28);
  });

  it('is never below 1', () => {
    expect(monsterHitPoints({ hp: null, hpDice: null }, 'average', min)).toBe(1);
    expect(monsterHitPoints({ hp: 0, hpDice: '1d4-3' }, 'roll', min)).toBe(1);
  });
});
