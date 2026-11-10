import { ABILITY_KEYS, type AbilityKey } from '@/domain/enums';

import { abilityPriority } from './quick-build';
import type { Scores } from './point-buy';

/** A source of random numbers in [0, 1). Injectable so tests are deterministic. */
export type Rng = () => number;

const d6 = (rng: Rng) => Math.floor(rng() * 6) + 1;

/** Roll 4d6 and drop the lowest die. */
export function rollAbilityScore(rng: Rng = Math.random): number {
  const dice = [d6(rng), d6(rng), d6(rng), d6(rng)].sort((a, b) => a - b);
  return dice[1]! + dice[2]! + dice[3]!;
}

/** Six rolled scores, highest first. */
export function rollAbilityScores(rng: Rng = Math.random): number[] {
  return Array.from({ length: 6 }, () => rollAbilityScore(rng)).sort((a, b) => b - a);
}

/** Assign a pool of six values to abilities in a class's priority order (highest value first). */
export function assignByPriority(pool: readonly number[], classIndex: string): Scores {
  const sorted = [...pool].sort((a, b) => b - a);
  const scores = {} as Scores;
  abilityPriority(classIndex).forEach((a, i) => {
    scores[a] = sorted[i]!;
  });
  return scores;
}

/**
 * Whether `value` can be put on `ability`: it must be in the pool and not already used by another
 * ability more often than the pool contains it. The ability's own current value is free to change.
 */
export function canAssign(
  pool: readonly number[],
  scores: Scores,
  ability: AbilityKey,
  value: number,
): boolean {
  const inPool = pool.filter((v) => v === value).length;
  const used = ABILITY_KEYS.filter((a) => a !== ability && scores[a] === value).length;
  return inPool > used;
}

/** Values from the pool not yet assigned to any ability (with duplicates counted). */
export function unassigned(pool: readonly number[], scores: Scores): number[] {
  const left = [...pool];
  for (const a of ABILITY_KEYS) {
    const i = left.indexOf(scores[a]);
    if (i >= 0) left.splice(i, 1);
  }
  return left;
}

/** Every score is a distinct use of the pool: the assignment is complete and valid. */
export function isCompleteAssignment(pool: readonly number[], scores: Scores): boolean {
  return (
    unassigned(pool, scores).length === 0 &&
    ABILITY_KEYS.every((a) => canAssign(pool, scores, a, scores[a]))
  );
}
