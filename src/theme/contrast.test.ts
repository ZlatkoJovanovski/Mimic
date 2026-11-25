import { contrastRatio } from '@/lib/contrast';

import { PALETTE_IDS, palettes, type ColorScheme, type Colors, type PaletteId } from './tokens';

/** Text must reach 4.5:1 (WCAG AA); lines and graphics that carry meaning 3:1. */
const TEXT = 4.5;
const GRAPHIC = 3;

type Pair = [fg: keyof Colors, bg: keyof Colors, min: number, where: string];

const PAIRS: Pair[] = [
  ['text', 'surface', TEXT, 'body text'],
  ['text', 'surfaceAlt', TEXT, 'text on cards'],
  ['textMuted', 'surface', TEXT, 'muted text'],
  ['textMuted', 'surfaceAlt', TEXT, 'muted text on cards'],
  ['primary', 'surface', TEXT, 'links and highlighted text'],
  ['primary', 'surfaceAlt', TEXT, 'highlighted text on cards'],
  ['onPrimary', 'primary', TEXT, 'primary buttons and selected chips'],
  ['onPrimary', 'danger', TEXT, 'danger buttons'],
  ['danger', 'surface', TEXT, 'error text'],
  ['danger', 'surfaceAlt', TEXT, 'error text on cards'],
  ['concentration', 'surface', TEXT, 'concentration marks'],
  ['slot', 'surface', GRAPHIC, 'spell slot marks'],
  ['hp', 'surface', GRAPHIC, 'hit point bar'],
  ['success', 'surface', GRAPHIC, 'healthy hit point bar'],
  ['primary', 'surface', GRAPHIC, 'slot pips and focus outline'],
  ['surface', 'text', TEXT, 'snackbar message (inverse bar)'],
  ['inverseAction', 'text', TEXT, 'snackbar action (inverse bar)'],
  ['border', 'surface', 1.1, 'dividers (decorative)'],
];

const CASES = PALETTE_IDS.flatMap((p) => (['light', 'dark'] as const).map((s) => [p, s] as const));

describe.each<[PaletteId, ColorScheme]>(CASES.map((c) => [...c]))(
  '%s %s theme contrast',
  (palette, scheme) => {
    it.each(PAIRS)('%s on %s is at least %s:1 (%s)', (fg, bg, min) => {
      const c = palettes[palette][scheme];
      expect(contrastRatio(c[fg], c[bg])).toBeGreaterThanOrEqual(min);
    });
  },
);

describe('contrastRatio', () => {
  it('matches known values', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5);
    expect(contrastRatio('#777777', '#FFFFFF')).toBeCloseTo(4.48, 1);
  });

  it('rejects other colour formats', () => {
    expect(() => contrastRatio('red', '#FFF')).toThrow();
  });
});
