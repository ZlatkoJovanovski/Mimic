/** Ability modifier per D&D 5e: floor((score - 10) / 2). */
export function abilityModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

/** Proficiency bonus by character level (1-20). */
export function proficiencyBonus(level: number): number {
  if (level < 1 || level > 20) throw new RangeError('level must be 1-20');
  return Math.ceil(level / 4) + 1;
}
