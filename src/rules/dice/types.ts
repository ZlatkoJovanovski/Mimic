/** Dice expression types. Pure: no platform imports. */

export const MAX_DICE = 100;
export const MAX_SIDES = 1000;
export const MAX_EXPLODES = 100;

/** Source of randomness. `nextInt(n)` returns an integer from 0 to n - 1. */
export interface Rng {
  nextInt(maxExclusive: number): number;
}

export type KeepMode = 'kh' | 'kl' | 'dh' | 'dl';

export interface KeepRule {
  mode: KeepMode;
  count: number;
}

export interface DiceTerm {
  kind: 'dice';
  sign: 1 | -1;
  count: number;
  sides: number;
  keep: KeepRule | null;
  explode: boolean;
}

export interface ConstTerm {
  kind: 'const';
  sign: 1 | -1;
  value: number;
}

export type Term = DiceTerm | ConstTerm;

export interface ParsedExpression {
  source: string;
  terms: Term[];
}

export interface DieResult {
  value: number;
  kept: boolean;
  /** This die was rolled because an earlier die exploded. */
  exploded: boolean;
}

export interface DiceTermResult {
  kind: 'dice';
  sign: 1 | -1;
  notation: string;
  sides: number;
  dice: DieResult[];
  /** Sum of the kept dice (before the sign). */
  subtotal: number;
}

export interface ConstTermResult {
  kind: 'const';
  sign: 1 | -1;
  value: number;
}

export type TermResult = DiceTermResult | ConstTermResult;

export interface RollResult {
  expression: string;
  terms: TermResult[];
  total: number;
  /** The kept d20 value when the first term is a d20 with exactly one kept die, else null. */
  natural: number | null;
}

export class ParseError extends Error {
  readonly position: number;
  constructor(message: string, position: number) {
    super(message);
    this.name = 'ParseError';
    this.position = position;
  }
}
