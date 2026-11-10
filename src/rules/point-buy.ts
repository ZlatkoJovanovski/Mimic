import type { AbilityKey } from '@/domain/enums';

export const POINT_BUY_BUDGET = 27;
export const POINT_BUY_MIN = 8;
export const POINT_BUY_MAX = 15;
export const STANDARD_ARRAY: readonly number[] = [15, 14, 13, 12, 10, 8];

/** Cost of each score from 8 to 15. */
export const POINT_BUY_COST: Record<number, number> = {
  8: 0,
  9: 1,
  10: 2,
  11: 3,
  12: 4,
  13: 5,
  14: 7,
  15: 9,
};

export type Scores = Record<AbilityKey, number>;

export const pointBuyCostOf = (score: number): number | undefined => POINT_BUY_COST[score];

export interface PointBuyResult {
  valid: boolean;
  spent: number;
  remaining: number;
  errors: string[];
}

/** Validate a full set of six scores against the 27-point budget (scores 8-15 only). */
export function validatePointBuy(scores: Scores, budget = POINT_BUY_BUDGET): PointBuyResult {
  const errors: string[] = [];
  let spent = 0;
  for (const [ability, score] of Object.entries(scores)) {
    const cost = pointBuyCostOf(score);
    if (cost === undefined)
      errors.push(`${ability.toUpperCase()} must be between ${POINT_BUY_MIN} and ${POINT_BUY_MAX}`);
    else spent += cost;
  }
  if (spent > budget) errors.push(`Spent ${spent} points but only ${budget} are available`);
  return { valid: errors.length === 0, spent, remaining: budget - spent, errors };
}

/** Whether raising a score by one is allowed with the points left. */
export function canIncrease(score: number, remaining: number): boolean {
  const next = pointBuyCostOf(score + 1);
  const current = pointBuyCostOf(score);
  return next !== undefined && current !== undefined && next - current <= remaining;
}

/** Whether lowering a (valid) score by one stays within 8-15. */
export const canDecrease = (score: number): boolean =>
  pointBuyCostOf(score) !== undefined && score > POINT_BUY_MIN;

/** True when the six scores are exactly the standard array in some order. */
export function isStandardArray(scores: Scores): boolean {
  const sorted = Object.values(scores).sort((a, b) => b - a);
  return sorted.length === STANDARD_ARRAY.length && sorted.every((s, i) => s === STANDARD_ARRAY[i]);
}

export const defaultPointBuy = (): Scores => ({ str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 });
