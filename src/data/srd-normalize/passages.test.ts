import { chunkText, splitSentences, toPassages, PASSAGE_CHARS } from './passages';

describe('passage chunks', () => {
  it('splits sentences without breaking numbers or lowercase continuations', () => {
    expect(splitSentences('You can move. Then act! Was it 5 ft. or 10 ft.? Yes.')).toEqual([
      'You can move.',
      'Then act!',
      'Was it 5 ft. or 10 ft.?',
      'Yes.',
    ]);
  });

  it('keeps short text whole and cuts long text on sentence ends', () => {
    expect(chunkText('One. Two.')).toEqual(['One. Two.']);
    const long = Array.from({ length: 40 }, (_, i) => `This is sentence number ${i} of the text.`).join(' ');
    const chunks = chunkText(long);
    expect(chunks.length).toBeGreaterThan(2);
    for (const c of chunks) {
      expect(c.length).toBeLessThanOrEqual(PASSAGE_CHARS + 60);
      expect(c.endsWith('.')).toBe(true);
    }
    expect(chunks.join(' ')).toBe(long);
  });

  it('cuts one enormous sentence on words', () => {
    const chunks = chunkText(`${'word '.repeat(600)}end.`);
    expect(chunks.length).toBeGreaterThan(3);
    expect(chunks.every((c) => c.length <= PASSAGE_CHARS + 10)).toBe(true);
  });

  it('keeps quotable kinds, numbers the chunks and tells the SRD from other books', () => {
    const rows = [
      { kind: 'rule', ref: 'combat', name: 'Combat', body: 'A. '.repeat(1) + 'B sentence here. '.repeat(120) },
      { kind: 'spell', ref: 'deepm:x', name: 'X', body: 'It burns.' },
      { kind: 'monster', ref: 'goblin', name: 'Goblin', body: 'small humanoid' },
      { kind: 'feature', ref: 'rage', name: 'Rage', body: '' },
    ];
    const p = toPassages(rows);
    expect(p.filter((x) => x.ref === 'combat').map((x) => x.part)).toEqual(
      Array.from({ length: p.filter((x) => x.ref === 'combat').length }, (_, i) => i),
    );
    expect(p.find((x) => x.ref === 'deepm:x')?.source).toBe('open5e');
    expect(p.find((x) => x.ref === 'combat')?.source).toBe('srd');
    expect(p.some((x) => x.kind === 'monster' || x.ref === 'rage')).toBe(false);
  });
});
