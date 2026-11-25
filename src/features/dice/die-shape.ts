/**
 * Outlines for the dice drawn on screen. Each is a polygon in a 100 x 100 box, as an SVG `points`
 * string. They are flat pictures that suggest the shape of a die, not 3D models.
 */
type Point = [number, number];

const polygon = (n: number, radius = 46, rotationDeg = -90): Point[] =>
  Array.from({ length: n }, (_, i) => {
    const a = ((rotationDeg + (360 / n) * i) * Math.PI) / 180;
    return [50 + radius * Math.cos(a), 50 + radius * Math.sin(a)];
  });

const toPoints = (pts: Point[]) => pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

/** A kite, like the face of a ten-sided die. */
const KITE: Point[] = [
  [50, 4],
  [92, 38],
  [50, 96],
  [8, 38],
];

/** The outline for a die with `sides` faces. Unusual sizes get a round-cornered hexagon. */
export function dieOutline(sides: number): string {
  switch (sides) {
    case 4:
      return toPoints([
        [50, 6],
        [95, 88],
        [5, 88],
      ]);
    case 6:
      return toPoints([
        [10, 10],
        [90, 10],
        [90, 90],
        [10, 90],
      ]);
    case 8:
      return toPoints(polygon(4, 47));
    case 10:
    case 100:
      return toPoints(KITE);
    case 12:
      return toPoints(polygon(5, 47));
    case 20:
      return toPoints(polygon(6, 47, -90));
    default:
      return toPoints(polygon(6, 44, -60));
  }
}

/** Lines inside the outline that make a d20 look like an icosahedron. */
export function dieFacets(sides: number): string[] {
  if (sides !== 20) return [];
  const hex = polygon(6, 47, -90);
  const inner = polygon(3, 24, -90);
  return [
    toPoints(inner),
    ...inner.map((p, i) => toPoints([p, hex[i * 2]!])),
    ...inner.map((p, i) => toPoints([p, hex[(i * 2 + 5) % 6]!])),
  ];
}

/** "d%" for the hundred-sided die, "d12" and so on for the others. */
export const dieLabel = (sides: number): string => (sides === 100 ? 'd%' : `d${sides}`);
