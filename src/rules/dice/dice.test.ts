import { parseDice } from './parse';
import { createRng, mulberry32, seededRng } from './rng';
import { damageExpression, doubleDice, rollDice, withBonus } from './roll';
import { ParseError, type Rng } from './types';

/** A scripted RNG: each call returns the next value minus 1 (so scripts read as die faces). */
const scripted = (...faces: number[]): Rng => {
  let i = 0;
  return { nextInt: () => faces[i++ % faces.length]! - 1 };
};

describe('parseDice', () => {
  it('parses dice, constants and signs', () => {
    expect(parseDice('2d6+3').terms).toEqual([
      { kind: 'dice', sign: 1, count: 2, sides: 6, keep: null, explode: false },
      { kind: 'const', sign: 1, value: 3 },
    ]);
    expect(parseDice(' - d8 - 2 ').terms).toEqual([
      { kind: 'dice', sign: -1, count: 1, sides: 8, keep: null, explode: false },
      { kind: 'const', sign: -1, value: 2 },
    ]);
    expect(parseDice('D20').terms[0]).toMatchObject({ count: 1, sides: 20 });
    expect(parseDice('d%').terms[0]).toMatchObject({ sides: 100 });
  });

  it('parses keep/drop and exploding', () => {
    expect(parseDice('4d6dl1').terms[0]).toMatchObject({ keep: { mode: 'dl', count: 1 } });
    expect(parseDice('4d6kh3').terms[0]).toMatchObject({ keep: { mode: 'kh', count: 3 } });
    expect(parseDice('2d20kl').terms[0]).toMatchObject({ keep: { mode: 'kl', count: 1 } });
    expect(parseDice('3d6dh').terms[0]).toMatchObject({ keep: { mode: 'dh', count: 1 } });
    expect(parseDice('3d6!').terms[0]).toMatchObject({ explode: true });
    expect(parseDice('3d6!kh2').terms[0]).toMatchObject({ explode: true });
    expect(parseDice('3d6kh2!').terms[0]).toMatchObject({ explode: true });
  });

  it('parses adv and dis', () => {
    expect(parseDice('d20+5 adv').terms[0]).toMatchObject({
      count: 2,
      sides: 20,
      keep: { mode: 'kh', count: 1 },
    });
    expect(parseDice('d20dis').terms[0]).toMatchObject({ keep: { mode: 'kl', count: 1 } });
  });

  it.each([
    ['', 0],
    ['   ', 3],
    ['2d', 2],
    ['2d6+', 4],
    ['2d6 3', 4],
    ['0d6', 0],
    ['101d6', 0],
    ['d1', 0],
    ['d1001', 0],
    ['4d6kh4', 6],
    ['4d6dl0', 6],
    ['d8 adv', 3],
    ['2d20 adv', 5],
    ['3d6!!', 4],
    ['abc', 0],
  ])('rejects %p with a position', (input, position) => {
    let error: unknown;
    try {
      parseDice(input);
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(ParseError);
    if (input.trim() !== '') expect((error as ParseError).position).toBe(position);
  });

  it('accepts the documented limits', () => {
    expect(() => parseDice('100d1000')).not.toThrow();
  });
});

describe('rollDice', () => {
  it('sums dice and constants', () => {
    const r = rollDice('2d6+3', scripted(4, 5));
    expect(r.total).toBe(12);
    expect(r.natural).toBeNull();
    expect(r.terms).toHaveLength(2);
  });

  it('subtracts', () => {
    expect(rollDice('d8-2-1d4', scripted(6, 3)).total).toBe(1);
  });

  it('reports the natural d20 and honours advantage and disadvantage', () => {
    const adv = rollDice('d20+5 adv', scripted(7, 15));
    expect(adv.total).toBe(20);
    expect(adv.natural).toBe(15);
    const dis = rollDice('d20+5 dis', scripted(7, 15));
    expect(dis.total).toBe(12);
    expect(dis.natural).toBe(7);
    expect(rollDice('2d20+1', scripted(3, 4)).natural).toBeNull();
    expect(rollDice('d12', scripted(3)).natural).toBeNull();
  });

  it('marks kept and dropped dice (4d6 drop lowest)', () => {
    const r = rollDice('4d6dl1', scripted(2, 6, 3, 5));
    const term = r.terms[0]!;
    if (term.kind !== 'dice') throw new Error('expected dice');
    expect(term.dice.map((d) => d.kept)).toEqual([false, true, true, true]);
    expect(r.total).toBe(14);
  });

  it('keep highest / drop highest / keep lowest', () => {
    expect(rollDice('4d6kh2', scripted(1, 6, 3, 5)).total).toBe(11);
    expect(rollDice('4d6dh1', scripted(1, 6, 3, 5)).total).toBe(9);
    expect(rollDice('4d6kl2', scripted(1, 6, 3, 5)).total).toBe(4);
  });

  it('drops only one die on ties', () => {
    const r = rollDice('3d6dl1', scripted(2, 2, 2));
    const term = r.terms[0]!;
    if (term.kind !== 'dice') throw new Error('expected dice');
    expect(term.dice.filter((d) => d.kept)).toHaveLength(2);
    expect(r.total).toBe(4);
  });

  it('explodes on the maximum and flags the extra dice', () => {
    const r = rollDice('2d6!', scripted(6, 2, 6, 3));
    const term = r.terms[0]!;
    if (term.kind !== 'dice') throw new Error('expected dice');
    expect(term.dice.map((d) => d.value)).toEqual([6, 2, 6, 3]);
    expect(term.dice.map((d) => d.exploded)).toEqual([false, false, true, true]);
    expect(r.total).toBe(17);
  });

  it('caps exploding at 100 rerolls', () => {
    const r = rollDice('d4!', scripted(4));
    const term = r.terms[0]!;
    if (term.kind !== 'dice') throw new Error('expected dice');
    expect(term.dice).toHaveLength(101);
    expect(r.total).toBe(404);
  });

  it('is deterministic for a seed', () => {
    const a = rollDice('10d20+4d6!', seededRng(42));
    const b = rollDice('10d20+4d6!', seededRng(42));
    expect(a).toEqual(b);
    expect(rollDice('10d20', seededRng(43)).total).not.toBe(a.total - 0.5);
  });

  it('keeps every roll in range', () => {
    const rng = seededRng(7);
    for (let i = 0; i < 500; i++) {
      const r = rollDice('3d8', rng);
      expect(r.total).toBeGreaterThanOrEqual(3);
      expect(r.total).toBeLessThanOrEqual(24);
    }
  });
});

describe('doubleDice (critical hits)', () => {
  it('doubles dice and leaves bonuses alone', () => {
    expect(doubleDice('1d8+3')).toBe('2d8+3');
    expect(doubleDice('2d6+1d4+2')).toBe('4d6+2d4+2');
    expect(doubleDice('1d6-1')).toBe('2d6-1');
    expect(doubleDice('d10')).toBe('2d10');
  });
});

describe('rng', () => {
  it('rejects invalid ranges', () => {
    const rng = seededRng(1);
    expect(() => rng.nextInt(0)).toThrow(RangeError);
    expect(() => rng.nextInt(1.5)).toThrow(RangeError);
  });

  it('uses rejection sampling: biased draws above the limit are discarded', () => {
    // n = 3: limit is 4294967295, so 4294967295 is rejected and the next draw is used.
    const draws = [4294967295, 7];
    const rng = createRng(() => draws.shift()!);
    expect(rng.nextInt(3)).toBe(1);
    expect(draws).toHaveLength(0);
  });

  it('d20 is uniform: chi-square on 60,000 rolls', () => {
    const rng = seededRng(20260101);
    const counts = new Array<number>(20).fill(0);
    const n = 60000;
    for (let i = 0; i < n; i++) counts[rng.nextInt(20)]!++;
    const expected = n / 20;
    const chi = counts.reduce((sum, c) => sum + (c - expected) ** 2 / expected, 0);
    // 19 degrees of freedom: the 0.1% critical value is 43.82.
    expect(chi).toBeLessThan(43.82);
  });

  it('mulberry32 is deterministic', () => {
    const a = mulberry32(5);
    const b = mulberry32(5);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});

describe('damage expressions', () => {
  it('appends bonuses and doubles only the dice on a crit', () => {
    expect(withBonus('1d20', 5)).toBe('1d20+5');
    expect(withBonus('1d20', -1)).toBe('1d20-1');
    expect(withBonus('1d20', 0)).toBe('1d20');
    expect(damageExpression('1d8', 3, false)).toBe('1d8+3');
    expect(damageExpression('1d8', 3, true)).toBe('2d8+3');
    expect(damageExpression('2d6', -1, true)).toBe('4d6-1');
    expect(damageExpression('1', 0, true)).toBe('1');
  });
});
