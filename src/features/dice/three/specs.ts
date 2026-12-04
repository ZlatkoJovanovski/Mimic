import type { DieSpec } from './engine';

const SHAPES = [4, 6, 8, 10, 12, 20];
/** The most 3D dice on the table at once. */
export const MAX_3D_DICE = 10;

export interface FlatDie {
  sides: number;
  value: number;
  kept: boolean;
  tint: DieSpec['tint'];
}

/**
 * The dice to throw in 3D for a roll, or null when a die has no real shape (a d7, say) and the
 * flat dice should be shown instead. A d100 becomes two ten-sided dice: tens and units.
 */
export function specsFor(dice: FlatDie[]): DieSpec[] | null {
  const out: DieSpec[] = [];
  for (const d of dice) {
    if (SHAPES.includes(d.sides)) {
      out.push({ sides: d.sides, value: d.value, kept: d.kept, tint: d.tint });
    } else if (d.sides === 100) {
      const tens = Math.floor((d.value % 100) / 10);
      const units = d.value % 10;
      out.push({
        sides: 10,
        value: tens === 0 ? 10 : tens,
        tens: true,
        kept: d.kept,
        tint: d.tint,
      });
      out.push({ sides: 10, value: units === 0 ? 10 : units, kept: d.kept, tint: d.tint });
    } else {
      return null;
    }
  }
  return out.slice(0, MAX_3D_DICE);
}

/** "#RRGGBB" to the number three.js takes. */
export const hexToNumber = (hex: string): number => parseInt(hex.replace('#', '').slice(0, 6), 16);
