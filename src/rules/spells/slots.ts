/** Spell slot rules: single-class tables, the multiclass caster level, and Pact Magic. */

/** Slots per spell level (index 0 = level 1) by combined caster level 1-20 (PHB multiclass table). */
export const MULTICLASS_SLOTS: readonly (readonly number[])[] = [
  [2, 0, 0, 0, 0, 0, 0, 0, 0],
  [3, 0, 0, 0, 0, 0, 0, 0, 0],
  [4, 2, 0, 0, 0, 0, 0, 0, 0],
  [4, 3, 0, 0, 0, 0, 0, 0, 0],
  [4, 3, 2, 0, 0, 0, 0, 0, 0],
  [4, 3, 3, 0, 0, 0, 0, 0, 0],
  [4, 3, 3, 1, 0, 0, 0, 0, 0],
  [4, 3, 3, 2, 0, 0, 0, 0, 0],
  [4, 3, 3, 3, 1, 0, 0, 0, 0],
  [4, 3, 3, 3, 2, 0, 0, 0, 0],
  [4, 3, 3, 3, 2, 1, 0, 0, 0],
  [4, 3, 3, 3, 2, 1, 0, 0, 0],
  [4, 3, 3, 3, 2, 1, 1, 0, 0],
  [4, 3, 3, 3, 2, 1, 1, 0, 0],
  [4, 3, 3, 3, 2, 1, 1, 1, 0],
  [4, 3, 3, 3, 2, 1, 1, 1, 0],
  [4, 3, 3, 3, 2, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 2, 1, 1],
];

const NO_SLOTS: readonly number[] = [0, 0, 0, 0, 0, 0, 0, 0, 0];

export type CasterKind = 'full' | 'half' | 'third' | 'pact' | 'none';

const FULL = ['bard', 'cleric', 'druid', 'sorcerer', 'wizard'];
const HALF = ['paladin', 'ranger'];
const THIRD_SUBCLASSES: Record<string, string> = {
  fighter: 'eldritch-knight',
  rogue: 'arcane-trickster',
};

export function casterKind(classIndex: string, subclassIndex: string | null = null): CasterKind {
  if (FULL.includes(classIndex)) return 'full';
  if (HALF.includes(classIndex)) return 'half';
  if (classIndex === 'warlock') return 'pact';
  if (THIRD_SUBCLASSES[classIndex] && THIRD_SUBCLASSES[classIndex] === subclassIndex)
    return 'third';
  return 'none';
}

export interface SlotClass {
  classIndex: string;
  subclassIndex: string | null;
  level: number;
  /** The class's own slots at this level, from the class table (index 0 = level 1). */
  spellSlots: readonly number[] | null;
}

export interface PactSlots {
  level: number;
  count: number;
}

export interface SlotTotals {
  /** Spell slots per spell level (index 0 = level 1), nine entries. */
  standard: number[];
  /** Warlock Pact Magic: all slots are the same level and are tracked apart from the rest. */
  pact: PactSlots | null;
  /** Combined caster level used for the standard slots (0 when there is none). */
  casterLevel: number;
}

/** Levels counted toward the multiclass caster level: full 1:1, half and third rounded down per class. */
export function casterLevel(classes: readonly SlotClass[]): number {
  let total = 0;
  for (const c of classes) {
    const kind = casterKind(c.classIndex, c.subclassIndex);
    if (kind === 'full') total += c.level;
    else if (kind === 'half') total += Math.floor(c.level / 2);
    else if (kind === 'third') total += Math.floor(c.level / 3);
  }
  return Math.min(20, total);
}

function pactFrom(row: readonly number[] | null): PactSlots | null {
  if (!row) return null;
  const i = row.findIndex((n) => n > 0);
  return i === -1 ? null : { level: i + 1, count: row[i]! };
}

const padded = (row: readonly number[]): number[] =>
  Array.from({ length: 9 }, (_, i) => row[i] ?? 0);

/**
 * Total slots for a character. One standard spellcasting class uses its own table; two or more use
 * the multiclass table at the combined caster level. Pact Magic is always separate.
 */
export function computeSlots(classes: readonly SlotClass[]): SlotTotals {
  const casters = classes.filter((c) => {
    const k = casterKind(c.classIndex, c.subclassIndex);
    return k === 'full' || k === 'half' || k === 'third';
  });
  const warlock = classes.find((c) => c.classIndex === 'warlock');
  const pact = warlock ? pactFrom(warlock.spellSlots) : null;
  const level = casterLevel(classes);

  let standard: number[];
  if (casters.length === 0) standard = [...NO_SLOTS];
  else if (casters.length === 1 && casters[0]!.spellSlots)
    standard = padded(casters[0]!.spellSlots);
  else standard = level === 0 ? [...NO_SLOTS] : [...MULTICLASS_SLOTS[level - 1]!];
  return { standard, pact, casterLevel: level };
}
