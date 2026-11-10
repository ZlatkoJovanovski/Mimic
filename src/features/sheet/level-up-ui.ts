/** Small pure helpers for the level-up screen. */
import type { AbilityKey } from '@/domain/enums';
import type { AsiChoice } from '@/rules/level-up';

export type AsiMode = 'one' | 'two';

/** "+2 to one ability" takes one pick; "+1 to two abilities" takes two. */
export function asiFromPicks(mode: AsiMode, picks: AbilityKey[]): AsiChoice {
  if (mode === 'one') return picks[0] ? { [picks[0]]: 2 } : {};
  return Object.fromEntries(picks.slice(0, 2).map((a) => [a, 1])) as AsiChoice;
}

/** Toggle an ability in the picks, respecting the limit for the mode. */
export function toggleAsiPick(
  mode: AsiMode,
  picks: AbilityKey[],
  ability: AbilityKey,
): AbilityKey[] {
  const limit = mode === 'one' ? 1 : 2;
  if (picks.includes(ability)) return picks.filter((a) => a !== ability);
  if (limit === 1) return [ability];
  return picks.length >= limit ? picks : [...picks, ability];
}

/** A random die roll from 1 to `sides`. The random source is injectable for tests. */
export const rollDie = (sides: number, rng: () => number = Math.random): number =>
  Math.floor(rng() * sides) + 1;
