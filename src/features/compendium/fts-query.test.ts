import { buildFtsQuery, HIT_END, HIT_START, splitHighlights, tokenize } from './fts-query';

describe('buildFtsQuery', () => {
  it('quotes each token with a prefix star and ANDs them', () => {
    expect(buildFtsQuery('fireball')).toBe('"fireball"*');
    expect(buildFtsQuery('fire ball')).toBe('"fire"* AND "ball"*');
    expect(buildFtsQuery('  Magic   Missile ')).toBe('"Magic"* AND "Missile"*');
  });

  it('drops quotes, operators and punctuation', () => {
    expect(buildFtsQuery('wizard"')).toBe('"wizard"*');
    expect(buildFtsQuery('"wizard')).toBe('"wizard"*');
    expect(buildFtsQuery('fire OR ball')).toBe('"fire"* AND "OR"* AND "ball"*');
    expect(buildFtsQuery('name:fire* NEAR(a b)')).toBe(
      '"name"* AND "fire"* AND "NEAR"* AND "a"* AND "b"*',
    );
    expect(buildFtsQuery('-fire ^ball (x)')).toBe('"fire"* AND "ball"* AND "x"*');
  });

  it('returns null for empty or symbol-only input', () => {
    expect(buildFtsQuery('')).toBeNull();
    expect(buildFtsQuery('   ')).toBeNull();
    expect(buildFtsQuery('"" * ( ) -')).toBeNull();
  });

  it('keeps accented and non-latin words', () => {
    expect(tokenize('Café déjà-vu')).toEqual(['Café', 'déjà', 'vu']);
    expect(tokenize('Огнена топка')).toEqual(['Огнена', 'топка']);
  });

  it('caps the number and length of tokens', () => {
    expect(tokenize('a b c d e f g h i j k')).toHaveLength(8);
    expect(tokenize('x'.repeat(100))[0]).toHaveLength(40);
  });
});

describe('splitHighlights', () => {
  it('splits plain and highlighted text', () => {
    const s = `A ${HIT_START}bright${HIT_END} streak of ${HIT_START}fire${HIT_END}`;
    expect(splitHighlights(s)).toEqual([
      { text: 'A ', hit: false },
      { text: 'bright', hit: true },
      { text: ' streak of ', hit: false },
      { text: 'fire', hit: true },
    ]);
  });

  it('handles no markers, empty and unbalanced input', () => {
    expect(splitHighlights('plain')).toEqual([{ text: 'plain', hit: false }]);
    expect(splitHighlights('')).toEqual([]);
    expect(splitHighlights(`x${HIT_START}open`)).toEqual([
      { text: 'x', hit: false },
      { text: 'open', hit: false },
    ]);
  });
});
