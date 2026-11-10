export type EncumbranceVariant = 'off' | 'standard' | 'variant';
export type EncumbranceStatus = 'none' | 'encumbered' | 'heavily-encumbered' | 'overloaded';

export const COINS_PER_POUND = 50;

export interface Coins {
  cp?: number;
  sp?: number;
  ep?: number;
  gp?: number;
  pp?: number;
}

export const coinCount = (c: Coins): number =>
  (c.cp ?? 0) + (c.sp ?? 0) + (c.ep ?? 0) + (c.gp ?? 0) + (c.pp ?? 0);

/** Total carried weight in pounds. Coins weigh 1 lb per 50 only when `coinWeight` is on. */
export function carriedWeight(
  items: { weight: number | null | undefined; quantity: number }[],
  coins: Coins = {},
  coinWeight = false,
): number {
  const gear = items.reduce((sum, i) => sum + (i.weight ?? 0) * i.quantity, 0);
  const money = coinWeight ? coinCount(coins) / COINS_PER_POUND : 0;
  return Math.round((gear + money) * 100) / 100;
}

/** Size multipliers for carrying capacity (PHB): Tiny x0.5, Large x2, Huge x4, Gargantuan x8. */
export const SIZE_CAPACITY: Record<string, number> = {
  tiny: 0.5,
  small: 1,
  medium: 1,
  large: 2,
  huge: 4,
  gargantuan: 8,
};

export interface EncumbranceResult {
  capacity: number;
  encumberedAt: number;
  heavilyEncumberedAt: number;
  /** Maximum to push, drag or lift. */
  liftLimit: number;
  weight: number;
  status: EncumbranceStatus;
  /** Feet of speed lost. */
  speedPenalty: number;
  /** When set, speed is reduced to this many feet (over capacity: push, drag or lift only). */
  speedLimit: number | null;
  /** Disadvantage on ability checks, attacks and Strength/Dexterity/Constitution saves. */
  disadvantage: boolean;
}

/**
 * Carrying capacity and encumbrance.
 * - `off`: never encumbered.
 * - `standard`: only the capacity limit (15 x Strength) matters.
 * - `variant`: encumbered above 5 x Str (speed -10), heavily above 10 x Str (speed -20, disadvantage).
 */
export function encumbrance(input: {
  strength: number;
  weight: number;
  variant: EncumbranceVariant;
  size?: string;
}): EncumbranceResult {
  const mult = SIZE_CAPACITY[(input.size ?? 'medium').toLowerCase()] ?? 1;
  const capacity = input.strength * 15 * mult;
  const encumberedAt = input.strength * 5 * mult;
  const heavilyEncumberedAt = input.strength * 10 * mult;
  const base = {
    capacity,
    encumberedAt,
    heavilyEncumberedAt,
    liftLimit: capacity * 2,
    weight: input.weight,
  };

  if (input.variant === 'off')
    return { ...base, status: 'none', speedPenalty: 0, speedLimit: null, disadvantage: false };
  if (input.weight > capacity)
    return { ...base, status: 'overloaded', speedPenalty: 0, speedLimit: 5, disadvantage: false };
  if (input.variant === 'standard')
    return { ...base, status: 'none', speedPenalty: 0, speedLimit: null, disadvantage: false };
  if (input.weight > heavilyEncumberedAt) {
    return {
      ...base,
      status: 'heavily-encumbered',
      speedPenalty: 20,
      speedLimit: null,
      disadvantage: true,
    };
  }
  if (input.weight > encumberedAt)
    return {
      ...base,
      status: 'encumbered',
      speedPenalty: 10,
      speedLimit: null,
      disadvantage: false,
    };
  return { ...base, status: 'none', speedPenalty: 0, speedLimit: null, disadvantage: false };
}
