import type { ProficiencyLevel } from './types';

/** Proficiency bonus by total character level (1-20). */
export function proficiencyBonus(level: number): number {
  if (!Number.isInteger(level) || level < 1 || level > 20)
    throw new RangeError('level must be 1-20');
  return Math.ceil(level / 4) + 1;
}

/** What a proficiency level adds to a check: full, double (expertise), half rounded down, or nothing. */
export function proficiencyContribution(
  level: ProficiencyLevel,
  bonus: number,
  halfWhenNone = false,
): { label: string; value: number } {
  switch (level) {
    case 'expertise':
      return { label: 'Expertise', value: bonus * 2 };
    case 'proficient':
      return { label: 'Proficiency', value: bonus };
    default:
      return halfWhenNone
        ? { label: 'Half proficiency', value: Math.floor(bonus / 2) }
        : { label: 'Proficiency', value: 0 };
  }
}
