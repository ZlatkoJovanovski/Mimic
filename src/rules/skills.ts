import type { AbilityKey } from '@/domain/enums';

import { proficiencyContribution } from './proficiency';
import {
  ABILITY_NAMES,
  derived,
  type BreakdownEntry,
  type Derived,
  type ProficiencyLevel,
} from './types';

/** Skill index (as in the SRD data) to its governing ability. */
export const SKILL_ABILITY: Record<string, AbilityKey> = {
  acrobatics: 'dex',
  'animal-handling': 'wis',
  arcana: 'int',
  athletics: 'str',
  deception: 'cha',
  history: 'int',
  insight: 'wis',
  intimidation: 'cha',
  investigation: 'int',
  medicine: 'wis',
  nature: 'int',
  perception: 'wis',
  performance: 'cha',
  persuasion: 'cha',
  religion: 'int',
  'sleight-of-hand': 'dex',
  stealth: 'dex',
  survival: 'wis',
};

export const SKILL_INDEXES = Object.keys(SKILL_ABILITY);

export interface CheckInput {
  abilityMod: number;
  ability: AbilityKey;
  level: ProficiencyLevel;
  proficiencyBonus: number;
  /** Jack of All Trades: half proficiency on checks you are not proficient in. */
  halfProficiency?: boolean;
  /** Extra labelled bonuses (items, effects, manual modifiers). */
  bonuses?: BreakdownEntry[];
}

/** Total bonus for an ability check using a skill or tool. */
export function checkBonus(i: CheckInput): Derived {
  return derived([
    { label: `${ABILITY_NAMES[i.ability]} modifier`, value: i.abilityMod },
    proficiencyContribution(i.level, i.proficiencyBonus, i.halfProficiency),
    ...(i.bonuses ?? []),
  ]);
}

/** Passive score: 10 + bonus, +5 with advantage, -5 with disadvantage. */
export function passiveScore(
  bonus: number,
  mode: 'normal' | 'advantage' | 'disadvantage' = 'normal',
): number {
  return 10 + bonus + (mode === 'advantage' ? 5 : mode === 'disadvantage' ? -5 : 0);
}
