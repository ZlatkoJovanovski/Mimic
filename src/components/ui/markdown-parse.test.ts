import { parseInline, parseMarkdown } from './markdown-parse';

describe('parseInline', () => {
  it('returns plain text unchanged', () => {
    expect(parseInline('Just words.')).toEqual([{ text: 'Just words.' }]);
  });

  it('parses bold, italic and both', () => {
    expect(parseInline('a **b** c *d* e ***f***')).toEqual([
      { text: 'a ' },
      { text: 'b', bold: true },
      { text: ' c ' },
      { text: 'd', italic: true },
      { text: ' e ' },
      { text: 'f', bold: true, italic: true },
    ]);
  });

  it('handles nested emphasis', () => {
    expect(parseInline('**bold and *italic* inside**')).toEqual([
      { text: 'bold and ', bold: true },
      { text: 'italic', bold: true, italic: true },
      { text: ' inside', bold: true },
    ]);
  });

  it('keeps unmatched markers and bullets-like asterisks literal', () => {
    expect(parseInline('5 * 3 = 15')).toEqual([{ text: '5 * 3 = 15' }]);
    expect(parseInline('**oops')).toEqual([{ text: '**oops' }]);
    expect(parseInline('a * b * c')).toEqual([{ text: 'a * b * c' }]);
  });
});

describe('parseMarkdown', () => {
  it('splits paragraphs on blank lines and joins wrapped lines', () => {
    const blocks = parseMarkdown('First line\ncontinues here.\n\nSecond paragraph.');
    expect(blocks).toEqual([
      { type: 'paragraph', spans: [{ text: 'First line continues here.' }] },
      { type: 'paragraph', spans: [{ text: 'Second paragraph.' }] },
    ]);
  });

  it('parses headings of levels 1 to 3', () => {
    const blocks = parseMarkdown('# One\n\n## Two\n\n### Three');
    expect(blocks.map((b) => (b.type === 'heading' ? b.level : 0))).toEqual([1, 2, 3]);
  });

  it('parses lists', () => {
    const blocks = parseMarkdown('Intro\n\n- alpha\n- **beta**\n- gamma');
    expect(blocks[1]).toEqual({
      type: 'list',
      items: [[{ text: 'alpha' }], [{ text: 'beta', bold: true }], [{ text: 'gamma' }]],
    });
  });

  it('parses pipe tables with alignment rows', () => {
    const md = '| Level | Bonus |\n|:--|--:|\n| 1st | +2 |\n| 5th | **+3** |\n\nAfter.';
    const blocks = parseMarkdown(md);
    expect(blocks[0]).toEqual({
      type: 'table',
      header: [[{ text: 'Level' }], [{ text: 'Bonus' }]],
      rows: [
        [[{ text: '1st' }], [{ text: '+2' }]],
        [[{ text: '5th' }], [{ text: '+3', bold: true }]],
      ],
    });
    expect(blocks[1]).toEqual({ type: 'paragraph', spans: [{ text: 'After.' }] });
  });

  it('treats a pipe line without a separator as text', () => {
    expect(parseMarkdown('| not a table |')[0]?.type).toBe('paragraph');
  });

  it('returns nothing for empty input', () => {
    expect(parseMarkdown('')).toEqual([]);
    expect(parseMarkdown('\n\n')).toEqual([]);
  });

  it('parses a real SRD rule section', () => {
    const rules = require('../../../data/5e-database/5e-SRD-Rule-Sections.json') as {
      desc: string;
    }[];
    const blocks = parseMarkdown(rules[0]!.desc);
    expect(blocks.length).toBeGreaterThan(2);
    expect(blocks.some((b) => b.type === 'heading')).toBe(true);
  });
});
