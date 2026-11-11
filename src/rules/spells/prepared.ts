/** How many spells a class can prepare, and whether a choice is allowed. */
import type { CasterStyle } from '../spell-limits';

/**
 * The number of spells a prepared caster can prepare each day, or null when the class does not
 * prepare (known casters). Cleric, druid and wizard: ability modifier + class level. Paladin:
 * ability modifier + half the level, rounded down. The minimum is 1.
 */
export function preparedLimit(input: {
  classIndex: string;
  style: CasterStyle | null;
  classLevel: number;
  abilityMod: number;
}): number | null {
  if (input.style !== 'prepared' && input.style !== 'spellbook') return null;
  const levels =
    input.classIndex === 'paladin' ? Math.floor(input.classLevel / 2) : input.classLevel;
  return Math.max(1, input.abilityMod + levels);
}

/**
 * Can another spell be prepared? Always-prepared spells (domain, oath) do not count toward the
 * limit. Cantrips are never prepared. A null limit means no limit.
 */
export function canPrepareMore(input: {
  limit: number | null;
  prepared: number;
  alwaysPrepared?: number;
}): boolean {
  if (input.limit === null) return true;
  return input.prepared - (input.alwaysPrepared ?? 0) < input.limit;
}

/** Spells over the limit (0 when the list is valid), for example after the ability score dropped. */
export function preparedOverflow(input: {
  limit: number | null;
  prepared: number;
  alwaysPrepared?: number;
}): number {
  if (input.limit === null) return 0;
  return Math.max(0, input.prepared - (input.alwaysPrepared ?? 0) - input.limit);
}
