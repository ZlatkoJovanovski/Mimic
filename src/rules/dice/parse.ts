import {
  MAX_DICE,
  MAX_SIDES,
  ParseError,
  type DiceTerm,
  type KeepMode,
  type ParsedExpression,
  type Term,
} from './types';

/**
 * Grammar (case-insensitive, spaces ignored):
 *   expr  := ['+'|'-'] term (('+'|'-') term)*
 *   term  := number | [number] 'd' (number | '%') ['!'] [keep] ['!'] [adv|dis]
 *   keep  := ('kh'|'kl'|'dh'|'dl') [number]
 * `adv` / `dis` turn a single d20 into 2d20kh1 / 2d20kl1.
 */
export function parseDice(source: string): ParsedExpression {
  const s = source.toLowerCase();
  let pos = 0;

  const skip = () => {
    while (pos < s.length && s[pos] === ' ') pos++;
  };
  const fail = (message: string, at = pos): never => {
    throw new ParseError(message, at);
  };
  const readInt = (): number | null => {
    const start = pos;
    while (pos < s.length && s[pos]! >= '0' && s[pos]! <= '9') pos++;
    return pos === start ? null : Number(s.slice(start, pos));
  };

  const terms: Term[] = [];
  let advMode: 'adv' | 'dis' | null = null;
  let advPos = 0;
  skip();
  if (pos >= s.length) fail('Enter a dice expression, like 2d6+3.');

  let sign: 1 | -1 = 1;
  if (s[pos] === '+' || s[pos] === '-') {
    sign = s[pos] === '-' ? -1 : 1;
    pos++;
    skip();
  }

  for (;;) {
    const termStart = pos;
    const n = readInt();
    if (pos < s.length && s[pos] === 'd' && !s.startsWith('dis', pos) && !s.startsWith('dh', pos)) {
      const count = n ?? 1;
      pos++;
      let sides: number;
      if (s[pos] === '%') {
        sides = 100;
        pos++;
      } else {
        const m = readInt();
        if (m === null) fail('Expected the number of sides after "d".');
        sides = m!;
      }
      if (count < 1) fail('Roll at least one die.', termStart);
      if (count > MAX_DICE) fail(`At most ${MAX_DICE} dice per roll.`, termStart);
      if (sides < 2) fail('A die needs at least 2 sides.', termStart);
      if (sides > MAX_SIDES) fail(`Dice have at most ${MAX_SIDES} sides.`, termStart);

      const term: DiceTerm = { kind: 'dice', sign, count, sides, keep: null, explode: false };
      const readExplode = () => {
        if (s[pos] === '!') {
          if (term.explode) fail('Only one "!" per term.');
          term.explode = true;
          pos++;
        }
      };
      readExplode();
      const mode = s.slice(pos, pos + 2);
      if (mode === 'kh' || mode === 'kl' || mode === 'dh' || mode === 'dl') {
        pos += 2;
        const k = readInt() ?? 1;
        if (k >= count) {
          fail(
            mode[0] === 'k' ? 'Cannot keep that many dice.' : 'Cannot drop that many dice.',
            pos,
          );
        }
        if (k < 1) fail('The number after the keep/drop rule must be at least 1.', pos);
        term.keep = { mode: mode as KeepMode, count: k };
      }
      readExplode();

      terms.push(term);
    } else if (n !== null) {
      terms.push({ kind: 'const', sign, value: n });
    } else {
      fail(pos >= s.length ? 'The expression ends too early.' : `Unexpected "${source[pos]}".`);
    }

    skip();
    const word = s.startsWith('adv', pos) ? 'adv' : s.startsWith('dis', pos) ? 'dis' : null;
    if (word) {
      if (advMode) fail('Use only one of adv or dis.');
      advMode = word;
      advPos = pos;
      pos += 3;
      skip();
    }
    if (pos >= s.length) break;
    const op = s[pos];
    if (op !== '+' && op !== '-') fail(`Unexpected "${source[pos]}".`);
    sign = op === '-' ? -1 : 1;
    pos++;
    skip();
  }

  if (advMode) {
    const target = terms.find(
      (x): x is DiceTerm =>
        x.kind === 'dice' && x.count === 1 && x.sides === 20 && !x.keep && !x.explode,
    );
    if (!target) fail('adv and dis only work on a single d20.', advPos);
    target!.count = 2;
    target!.keep = { mode: advMode === 'adv' ? 'kh' : 'kl', count: 1 };
  }
  return { source: source.trim(), terms };
}
