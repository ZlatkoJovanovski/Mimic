import {
  assignByPriority,
  canAssign,
  isCompleteAssignment,
  rollAbilityScore,
  rollAbilityScores,
  unassigned,
} from './ability-scores';
import { STANDARD_ARRAY, type Scores } from './point-buy';

/** A random source that replays a fixed list of values in [0, 1). */
const seq = (values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length]!;
};
// 0.99 -> 6, 0.5 -> 4, 0.0 -> 1, 0.2 -> 2

describe('rolling', () => {
  it('rolls 4d6 and drops the lowest die', () => {
    expect(rollAbilityScore(seq([0.99, 0.99, 0.99, 0.0]))).toBe(18);
    expect(rollAbilityScore(seq([0.0, 0.0, 0.0, 0.0]))).toBe(3);
    expect(rollAbilityScore(seq([0.5, 0.2, 0.99, 0.0]))).toBe(4 + 2 + 6);
  });

  it('always stays between 3 and 18, over many real rolls', () => {
    for (let i = 0; i < 500; i++) {
      const s = rollAbilityScore();
      expect(s).toBeGreaterThanOrEqual(3);
      expect(s).toBeLessThanOrEqual(18);
    }
  });

  it('rolls six scores, highest first', () => {
    const scores = rollAbilityScores(seq([0.99, 0.5, 0.2, 0.0, 0.3, 0.8]));
    expect(scores).toHaveLength(6);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
  });
});

describe('assignment', () => {
  const pool = [15, 14, 13, 12, 10, 8];

  it('assigns the pool in class priority order', () => {
    expect(assignByPriority(pool, 'wizard')).toMatchObject({
      int: 15,
      con: 14,
      dex: 13,
      wis: 12,
      cha: 10,
      str: 8,
    });
    // Unsorted pools are sorted first.
    expect(assignByPriority([8, 15, 10], 'fighter').str).toBe(15);
  });

  const full: Scores = { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 };

  it('knows which values can go where', () => {
    expect(canAssign(pool, full, 'str', 15)).toBe(true); // its own value
    expect(canAssign(pool, full, 'str', 14)).toBe(false); // already on dex
    expect(canAssign(pool, full, 'str', 9)).toBe(false); // not in the pool
  });

  it('allows duplicates only as many times as the pool has them', () => {
    const rolled = [14, 14, 12, 11, 9, 8];
    const scores: Scores = { str: 14, dex: 14, con: 12, int: 11, wis: 9, cha: 8 };
    expect(canAssign(rolled, scores, 'con', 14)).toBe(false); // both 14s are used
    expect(canAssign(rolled, scores, 'str', 14)).toBe(true);
    expect(isCompleteAssignment(rolled, scores)).toBe(true);
  });

  it('lists what is left and detects incomplete assignments', () => {
    expect(unassigned(pool, full)).toEqual([]);
    expect(isCompleteAssignment(pool, full)).toBe(true);
    const dup: Scores = { ...full, cha: 15 };
    expect(isCompleteAssignment(pool, dup)).toBe(false);
    expect(unassigned(pool, dup)).toEqual([8]);
    expect(isCompleteAssignment(STANDARD_ARRAY, full)).toBe(true);
  });
});
