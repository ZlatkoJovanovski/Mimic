import { parseDice } from './parse';
import {
  MAX_EXPLODES,
  type DiceTerm,
  type DiceTermResult,
  type DieResult,
  type ParsedExpression,
  type Rng,
  type RollResult,
  type TermResult,
} from './types';

export function notation(term: DiceTerm): string {
  const keep = term.keep ? `${term.keep.mode}${term.keep.count}` : '';
  return `${term.count}d${term.sides}${term.explode ? '!' : ''}${keep}`;
}

function rollTerm(term: DiceTerm, rng: Rng): DiceTermResult {
  const dice: DieResult[] = [];
  for (let i = 0; i < term.count; i++) {
    dice.push({ value: rng.nextInt(term.sides) + 1, kept: true, exploded: false });
  }
  if (term.explode) {
    let extra = 0;
    // Each die that shows the maximum adds another die, up to the cap.
    for (let i = 0; i < dice.length && extra < MAX_EXPLODES; i++) {
      if (dice[i]!.value === term.sides) {
        dice.push({ value: rng.nextInt(term.sides) + 1, kept: true, exploded: true });
        extra++;
      }
    }
  }
  if (term.keep) {
    const { mode, count } = term.keep;
    // Rank dice by value (stable on ties), then drop the ones outside the rule.
    const order = dice.map((d, i) => ({ d, i })).sort((a, b) => a.d.value - b.d.value || a.i - b.i);
    const keepHigh = mode === 'kh' || mode === 'dl';
    const keepCount = mode === 'kh' || mode === 'kl' ? count : dice.length - count;
    const kept = keepHigh ? order.slice(order.length - keepCount) : order.slice(0, keepCount);
    const keptSet = new Set(kept.map((k) => k.i));
    dice.forEach((d, i) => {
      d.kept = keptSet.has(i);
    });
  }
  const subtotal = dice.reduce((sum, d) => sum + (d.kept ? d.value : 0), 0);
  return {
    kind: 'dice',
    sign: term.sign,
    notation: notation(term),
    sides: term.sides,
    dice,
    subtotal,
  };
}

export function rollParsed(parsed: ParsedExpression, rng: Rng): RollResult {
  const terms: TermResult[] = parsed.terms.map((t) => (t.kind === 'const' ? t : rollTerm(t, rng)));
  const total = terms.reduce(
    (sum, t) => sum + t.sign * (t.kind === 'const' ? t.value : t.subtotal),
    0,
  );
  const first = terms[0];
  let natural: number | null = null;
  if (first?.kind === 'dice' && first.sides === 20) {
    const kept = first.dice.filter((d) => d.kept);
    if (kept.length === 1) natural = kept[0]!.value;
  }
  return { expression: parsed.source, terms, total, natural };
}

/** Parse and roll an expression. Throws ParseError for invalid input. */
export function rollDice(expression: string, rng: Rng): RollResult {
  return rollParsed(parseDice(expression), rng);
}

/**
 * Critical hit: every dice term is rolled twice as many dice (flat bonuses stay the same).
 * Works on the expression text, so the result is a new expression to roll.
 */
export function doubleDice(expression: string): string {
  const parsed = parseDice(expression);
  return parsed.terms
    .map((t, i) => {
      const op = t.sign === -1 ? '-' : i === 0 ? '' : '+';
      if (t.kind === 'const') return `${op}${t.value}`;
      const keep = t.keep ? `${t.keep.mode}${t.keep.count}` : '';
      return `${op}${t.count * 2}d${t.sides}${t.explode ? '!' : ''}${keep}`;
    })
    .join('');
}

/** "1d20+5" / "1d8-1": the dice with a flat bonus appended (nothing for a zero bonus). */
export function withBonus(dice: string, bonus: number): string {
  return bonus === 0 ? dice : `${dice}${bonus > 0 ? '+' : '-'}${Math.abs(bonus)}`;
}

/** Damage expression for an attack; a critical hit doubles the dice but not the bonus. */
export function damageExpression(dice: string, bonus: number, crit: boolean): string {
  return withBonus(crit ? doubleDice(dice) : dice, bonus);
}
