import type { RollResult } from '@/rules/dice/types';

/** One die to show on the dice stage. */
export interface StageDie {
  sides: number;
  value: number;
  /** Dropped dice (the lower of two, with advantage) are shown faded. */
  kept: boolean;
}

export interface StageRoll {
  /** Changes with every roll so the same result twice still animates again. */
  id: number;
  label: string;
  expression: string;
  total: number;
  natural: number | null;
  dice: StageDie[];
}

/** The most dice drawn at once; the rest are summarised ("+12 more"). */
export const MAX_STAGE_DICE = 8;

let counter = 0;

/** The dice of a roll result, in order, ready for the stage. */
export function stageFromResult(result: RollResult, label = ''): StageRoll {
  const dice: StageDie[] = result.terms.flatMap((t) =>
    t.kind === 'dice' ? t.dice.map((d) => ({ sides: t.sides, value: d.value, kept: d.kept })) : [],
  );
  return {
    id: ++counter,
    label,
    expression: result.expression,
    total: result.total,
    natural: result.natural,
    dice,
  };
}
