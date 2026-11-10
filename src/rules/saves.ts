import type { AbilityKey } from '@/domain/enums';

import { proficiencyContribution } from './proficiency';
import { ABILITY_NAMES, derived, type BreakdownEntry, type Derived } from './types';

export interface SaveInput {
  ability: AbilityKey;
  abilityMod: number;
  proficient: boolean;
  proficiencyBonus: number;
  bonuses?: BreakdownEntry[];
}

/** Saving throw bonus: ability modifier, plus proficiency when proficient, plus extra bonuses. */
export function savingThrow(i: SaveInput): Derived {
  return derived([
    { label: `${ABILITY_NAMES[i.ability]} modifier`, value: i.abilityMod },
    proficiencyContribution(i.proficient ? 'proficient' : 'none', i.proficiencyBonus),
    ...(i.bonuses ?? []),
  ]);
}
