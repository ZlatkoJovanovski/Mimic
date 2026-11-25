import { derived, type BreakdownEntry, type Derived } from './types';

/** Average HP for one level of a hit die, rounded up: d6 -> 4, d8 -> 5, d10 -> 6, d12 -> 7. */
export const averageHpPerLevel = (hitDie: number): number => Math.floor(hitDie / 2) + 1;

/** HP gained for one level: the die result (or average) plus Constitution, never less than 1. */
export function hpGain(hitDie: number, conMod: number, roll?: number): number {
  return Math.max(1, (roll ?? averageHpPerLevel(hitDie)) + conMod);
}

export interface HpClassEntry {
  hitDie: number;
  level: number;
  /**
   * Rolled HP dice. For the starting class they cover levels 2..level (level 1 is always the
   * maximum). For any other class they cover levels 1..level. Missing entries use the average.
   */
  rolls?: number[];
}

export interface MaxHpInput {
  /** The starting class first. */
  classes: HpClassEntry[];
  conMod: number;
  /** Extra HP per character level, e.g. Dwarven Toughness (+1) or the Tough feat (+2). */
  bonusPerLevel?: { label: string; value: number }[];
  /** Other flat bonuses. */
  bonuses?: BreakdownEntry[];
  /** A manually set maximum replaces the calculation. */
  override?: number | null;
}

/** Maximum hit points with a breakdown. */
export function maxHp(i: MaxHpInput): Derived {
  if (i.override !== null && i.override !== undefined) {
    return {
      value: Math.max(1, i.override),
      breakdown: [{ label: 'Manual maximum', value: Math.max(1, i.override) }],
    };
  }

  let dice = 0;
  let gained = 0;
  let totalLevel = 0;
  i.classes.forEach((c, index) => {
    for (let lvl = 1; lvl <= c.level; lvl++) {
      totalLevel += 1;
      const isCharacterFirstLevel = index === 0 && lvl === 1;
      const rollIndex = index === 0 ? lvl - 2 : lvl - 1;
      const die = isCharacterFirstLevel ? c.hitDie : clampRoll(c.rolls?.[rollIndex], c.hitDie);
      dice += die;
      gained += hpGain(c.hitDie, i.conMod, isCharacterFirstLevel ? c.hitDie : die);
    }
  });

  const first = i.classes[0];
  const entries: BreakdownEntry[] = [
    {
      label: first ? `Level 1 (d${first.hitDie} maximum) and later hit dice` : 'Hit dice',
      value: dice,
    },
    { label: `Constitution modifier x ${totalLevel}`, value: gained - dice },
    ...(i.bonusPerLevel ?? []).map((b) => ({
      label: `${b.label} x ${totalLevel}`,
      value: b.value * totalLevel,
    })),
    ...(i.bonuses ?? []),
  ];
  const result = derived(entries);
  return result.value < 1 ? { value: 1, breakdown: result.breakdown } : result;
}

/** A recorded hit point roll can only be 1 to the size of the die; a missing one counts as the average. */
export function clampRoll(roll: number | undefined, hitDie: number): number {
  if (roll === undefined) return averageHpPerLevel(hitDie);
  return Math.min(hitDie, Math.max(1, Math.floor(roll)));
}

/** Hit dice available to spend on rests: one die per level, grouped by die size. */
export function hitDicePool(
  classes: { hitDie: number; level: number }[],
): { die: number; count: number }[] {
  const byDie = new Map<number, number>();
  for (const c of classes) byDie.set(c.hitDie, (byDie.get(c.hitDie) ?? 0) + c.level);
  return [...byDie.entries()].sort((a, b) => b[0] - a[0]).map(([die, count]) => ({ die, count }));
}
