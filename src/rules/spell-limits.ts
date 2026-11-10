/** How many cantrips and spells a level 1 character picks during creation. */
export type CasterStyle = 'known' | 'prepared' | 'spellbook';

export const CASTER_STYLE: Record<string, CasterStyle> = {
  bard: 'known',
  sorcerer: 'known',
  warlock: 'known',
  ranger: 'known',
  cleric: 'prepared',
  druid: 'prepared',
  paladin: 'prepared',
  wizard: 'spellbook',
};

/** Spells in a new wizard's spellbook. */
export const WIZARD_STARTING_SPELLBOOK = 6;

export interface SpellPicks {
  style: CasterStyle | null;
  cantrips: number;
  spells: number;
}

/**
 * Level 1 picks. Known casters use the class table; prepared casters pick as many spells as they
 * can prepare (ability modifier + level, minimum 1); wizards fill a six-spell spellbook.
 */
export function level1SpellPicks(input: {
  classIndex: string;
  cantripsKnown: number;
  spellsKnown: number | null;
  slots: number;
  abilityMod: number;
}): SpellPicks {
  const style = CASTER_STYLE[input.classIndex] ?? null;
  if (!style || input.slots === 0) return { style, cantrips: input.cantripsKnown, spells: 0 };
  if (style === 'known')
    return { style, cantrips: input.cantripsKnown, spells: input.spellsKnown ?? 0 };
  if (style === 'spellbook')
    return { style, cantrips: input.cantripsKnown, spells: WIZARD_STARTING_SPELLBOOK };
  return { style, cantrips: input.cantripsKnown, spells: Math.max(1, input.abilityMod + 1) };
}
