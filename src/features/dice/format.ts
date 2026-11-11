import type { DiceTermResult, RollResult } from '@/rules/dice/types';

/** "4, ~~2~~, 6" style breakdown of the dice in a term (dropped dice in parentheses). */
export function formatDice(term: DiceTermResult): string {
  return term.dice
    .map((d) => (d.kept ? String(d.value) : `(${d.value})`) + (d.exploded ? '!' : ''))
    .join(', ');
}

/** A one-line spoken/readable summary: "2d6+3 = 12 [4, 5] + 3". */
export function summarize(result: RollResult): string {
  const parts = result.terms.map((t, i) => {
    const sign = t.sign === -1 ? '-' : i === 0 ? '' : '+';
    return t.kind === 'const' ? `${sign}${t.value}` : `${sign}[${formatDice(t)}]`;
  });
  return `${result.expression} = ${result.total}: ${parts.join(' ')}`;
}

export type CritState = 'crit' | 'fumble' | null;

/** Natural 20 or 1 on a d20 roll. */
export function critState(result: RollResult): CritState {
  if (result.natural === 20) return 'crit';
  if (result.natural === 1) return 'fumble';
  return null;
}
