/**
 * A tiny stroke font for the numbers printed on the dice: each digit is a few polylines in a
 * 0.6 wide, 1 high box. The scene turns the strokes into thin flat triangles, so numbers need no
 * font file or image.
 */
export type Point2 = [number, number];
export const GLYPH_WIDTH = 0.6;
export const GLYPH_HEIGHT = 1;

const ellipse = (cx: number, cy: number, rx: number, ry: number, steps = 18): Point2[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = (i / steps) * Math.PI * 2 + Math.PI / 2;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)] as Point2;
  });

const six: Point2[] = [
  [0.5, 0.95],
  [0.25, 1],
  [0.08, 0.8],
  [0.03, 0.4],
  [0.1, 0.1],
  [0.3, 0],
  [0.5, 0.08],
  [0.58, 0.3],
  [0.5, 0.52],
  [0.3, 0.6],
  [0.08, 0.45],
];

const GLYPHS: Record<string, Point2[][]> = {
  '0': [ellipse(0.3, 0.5, 0.27, 0.5)],
  '1': [
    [
      [0.1, 0.78],
      [0.32, 1],
      [0.32, 0],
    ],
  ],
  '2': [
    [
      [0.03, 0.78],
      [0.1, 0.93],
      [0.3, 1],
      [0.5, 0.93],
      [0.57, 0.75],
      [0.5, 0.58],
      [0.03, 0],
      [0.6, 0],
    ],
  ],
  '3': [
    [
      [0.03, 0.9],
      [0.3, 1],
      [0.55, 0.88],
      [0.55, 0.7],
      [0.25, 0.55],
      [0.55, 0.4],
      [0.57, 0.12],
      [0.3, 0],
      [0.03, 0.1],
    ],
  ],
  '4': [
    [
      [0.45, 0],
      [0.45, 1],
      [0, 0.3],
      [0.62, 0.3],
    ],
  ],
  '5': [
    [
      [0.55, 1],
      [0.08, 1],
      [0.03, 0.55],
      [0.3, 0.62],
      [0.52, 0.52],
      [0.58, 0.28],
      [0.45, 0.05],
      [0.25, 0],
      [0.03, 0.1],
    ],
  ],
  '6': [six],
  '7': [
    [
      [0, 1],
      [0.6, 1],
      [0.2, 0],
    ],
  ],
  '8': [ellipse(0.3, 0.76, 0.24, 0.24), ellipse(0.3, 0.26, 0.28, 0.26)],
  '9': [six.map(([x, y]) => [GLYPH_WIDTH - x, 1 - y] as Point2)],
};

/** The strokes of a string of digits laid out left to right, centred on the origin. */
export function textStrokes(text: string, gap = 0.18): Point2[][] {
  const advance = GLYPH_WIDTH + gap;
  const total = text.length * advance - gap;
  const strokes: Point2[][] = [];
  [...text].forEach((ch, i) => {
    const glyph = GLYPHS[ch];
    if (!glyph) return;
    const dx = i * advance - total / 2;
    for (const line of glyph) strokes.push(line.map(([x, y]) => [x + dx, y - 0.5] as Point2));
  });
  return strokes;
}

/** Width of `text` in glyph units (height is 1). */
export const textWidth = (text: string, gap = 0.18): number =>
  text.length * (GLYPH_WIDTH + gap) - gap;

/** Thin flat triangles ([x, y] pairs, three per triangle) that draw the strokes with a given thickness. */
export function strokeTriangles(strokes: Point2[][], thickness: number): number[] {
  const out: number[] = [];
  const half = thickness / 2;
  const quad = (a: Point2, b: Point2) => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    // Extend each end a little so joints have no gaps.
    const ax = a[0] - ux * half;
    const ay = a[1] - uy * half;
    const bx = b[0] + ux * half;
    const by = b[1] + uy * half;
    const nx = -uy * half;
    const ny = ux * half;
    out.push(ax + nx, ay + ny, ax - nx, ay - ny, bx + nx, by + ny);
    out.push(ax - nx, ay - ny, bx - nx, by - ny, bx + nx, by + ny);
  };
  for (const line of strokes)
    for (let i = 0; i + 1 < line.length; i++) quad(line[i]!, line[i + 1]!);
  return out;
}
