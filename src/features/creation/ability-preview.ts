import { ABILITY_KEYS, type AbilityKey } from '@/domain/enums';
import { abilityModifier } from '@/rules/abilities';

import type { CreationDraft, RaceCreationData } from './draft';

export type Bonuses = Record<AbilityKey, number>;

/** Racial bonuses a draft will receive: fixed race and subrace bonuses plus the chosen ones. */
export function racialBonuses(draft: CreationDraft, race: RaceCreationData | null): Bonuses {
  const out = Object.fromEntries(ABILITY_KEYS.map((a) => [a, 0])) as Bonuses;
  if (!race) return out;
  const add = (ability: string, amount: number) => {
    if ((ABILITY_KEYS as readonly string[]).includes(ability)) out[ability as AbilityKey] += amount;
  };
  race.abilityBonuses.forEach((b) => add(b.ability, b.bonus));
  race.subraces
    .find((s) => `srd:${s.index}` === draft.subraceRef)
    ?.abilityBonuses.forEach((b) => add(b.ability, b.bonus));
  if (race.abilityBonusChoice) {
    // Each chosen ability gets +1 (half-elf style picks).
    (draft.choices[race.abilityBonusChoice.id] ?? []).forEach((a) => add(a, 1));
  }
  return out;
}

/** Final score and modifier per ability, capped at 20, for the previews on the abilities step. */
export function previewScores(draft: CreationDraft, race: RaceCreationData | null) {
  const bonus = racialBonuses(draft, race);
  return Object.fromEntries(
    ABILITY_KEYS.map((a) => {
      const total = Math.min(20, draft.abilities[a] + bonus[a]);
      return [
        a,
        { base: draft.abilities[a], bonus: bonus[a], total, modifier: abilityModifier(total) },
      ];
    }),
  ) as Record<AbilityKey, { base: number; bonus: number; total: number; modifier: number }>;
}
