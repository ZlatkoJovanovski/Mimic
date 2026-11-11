import { rollDice } from '@/rules/dice/roll';
import { ParseError, type Rng } from '@/rules/dice/types';

export type HpMode = 'average' | 'roll';

/**
 * Hit points for one monster: its listed average, or a roll of its hit dice (for example
 * "4d8+8"). If the dice cannot be rolled, the average is used. Always at least 1.
 */
export function monsterHitPoints(
  monster: { hp: number | null; hpDice: string | null },
  mode: HpMode,
  rng: Rng,
): number {
  const average = monster.hp ?? 1;
  if (mode === 'average' || !monster.hpDice) return Math.max(1, average);
  try {
    return Math.max(1, rollDice(monster.hpDice.replace(/\s+/g, ''), rng).total);
  } catch (e) {
    if (e instanceof ParseError) return Math.max(1, average);
    throw e;
  }
}
