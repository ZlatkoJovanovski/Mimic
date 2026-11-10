import type { AbilityKey } from '@/domain/enums';

import { STANDARD_ARRAY, type Scores } from './point-buy';

/**
 * Ability priority per class (highest first), following the quick-build suggestions in the
 * Player's Handbook. Used by Quick mode to place the standard array.
 */
export const CLASS_ABILITY_PRIORITY: Record<string, AbilityKey[]> = {
  barbarian: ['str', 'con', 'dex', 'wis', 'cha', 'int'],
  bard: ['cha', 'dex', 'con', 'wis', 'int', 'str'],
  cleric: ['wis', 'con', 'str', 'cha', 'dex', 'int'],
  druid: ['wis', 'con', 'dex', 'int', 'cha', 'str'],
  fighter: ['str', 'con', 'dex', 'wis', 'cha', 'int'],
  monk: ['dex', 'wis', 'con', 'str', 'int', 'cha'],
  paladin: ['str', 'cha', 'con', 'wis', 'dex', 'int'],
  ranger: ['dex', 'wis', 'con', 'str', 'int', 'cha'],
  rogue: ['dex', 'con', 'int', 'cha', 'wis', 'str'],
  sorcerer: ['cha', 'con', 'dex', 'wis', 'int', 'str'],
  warlock: ['cha', 'con', 'dex', 'wis', 'int', 'str'],
  wizard: ['int', 'con', 'dex', 'wis', 'cha', 'str'],
};

const DEFAULT_PRIORITY: AbilityKey[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

export const abilityPriority = (classIndex: string): AbilityKey[] =>
  CLASS_ABILITY_PRIORITY[classIndex] ?? DEFAULT_PRIORITY;

/** Assign the standard array (15, 14, 13, 12, 10, 8) in priority order for a class. */
export function quickAbilities(classIndex: string): Scores {
  const scores = {} as Scores;
  abilityPriority(classIndex).forEach((a, i) => {
    scores[a] = STANDARD_ARRAY[i]!;
  });
  return scores;
}

/** Classes that choose a subclass at level 1 in the SRD (cleric domain, sorcerer origin, warlock patron). */
export const LEVEL_1_SUBCLASS_CLASSES: readonly string[] = ['cleric', 'sorcerer', 'warlock'];
export const needsSubclassAtLevel1 = (classIndex: string): boolean =>
  LEVEL_1_SUBCLASS_CLASSES.includes(classIndex);

/** Starting wealth by class if starting equipment is skipped (PHB): `dice` d4s times `multiplier` gp. */
export const STARTING_WEALTH: Record<string, { dice: number; multiplier: number }> = {
  barbarian: { dice: 2, multiplier: 10 },
  bard: { dice: 5, multiplier: 10 },
  cleric: { dice: 5, multiplier: 10 },
  druid: { dice: 2, multiplier: 10 },
  fighter: { dice: 5, multiplier: 10 },
  monk: { dice: 5, multiplier: 1 },
  paladin: { dice: 5, multiplier: 10 },
  ranger: { dice: 5, multiplier: 10 },
  rogue: { dice: 4, multiplier: 10 },
  sorcerer: { dice: 3, multiplier: 10 },
  warlock: { dice: 4, multiplier: 10 },
  wizard: { dice: 4, multiplier: 10 },
};

/** Average starting gold (a d4 averages 2.5), rounded down. */
export function averageStartingGold(classIndex: string): number {
  const w = STARTING_WEALTH[classIndex];
  return w ? Math.floor(w.dice * 2.5 * w.multiplier) : 0;
}
