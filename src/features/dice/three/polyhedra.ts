/**
 * Real dice shapes as plain data (no 3D library): the corners of each polyhedron and its flat
 * faces, found by grouping coplanar corners. Used by the 3D dice scene and unit tested.
 */
export type Vec3 = [number, number, number];

export interface Face {
  /** Corner indexes in counter-clockwise order seen from outside. */
  indices: number[];
  normal: Vec3;
  center: Vec3;
  /** Distance from the die's centre to this face. */
  distance: number;
  /** Radius of the largest circle that fits in the face (for sizing the number). */
  inradius: number;
  /** Unit vector in the face pointing from its centre to a corner: where the number's top points. */
  up: Vec3;
}

export interface Polyhedron {
  sides: number;
  vertices: Vec3[];
  faces: Face[];
}

const PHI = (1 + Math.sqrt(5)) / 2;

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const length = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
const normalize = (a: Vec3): Vec3 => scale(a, 1 / (length(a) || 1));

/** Corners of the standard dice (before scaling to a common size). */
function corners(sides: number): Vec3[] {
  switch (sides) {
    case 4:
      return [
        [1, 1, 1],
        [1, -1, -1],
        [-1, 1, -1],
        [-1, -1, 1],
      ];
    case 6: {
      const v: Vec3[] = [];
      for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) v.push([x, y, z]);
      return v;
    }
    case 8:
      return [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 1, 0],
        [0, -1, 0],
        [0, 0, 1],
        [0, 0, -1],
      ];
    case 12: {
      const v: Vec3[] = [];
      for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) v.push([x, y, z]);
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          v.push([0, a / PHI, b * PHI]);
          v.push([a / PHI, b * PHI, 0]);
          v.push([a * PHI, 0, b / PHI]);
        }
      return v;
    }
    case 20: {
      const v: Vec3[] = [];
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          v.push([0, a, b * PHI]);
          v.push([a, b * PHI, 0]);
          v.push([b * PHI, 0, a]);
        }
      return v;
    }
    case 10:
      return trapezohedron();
    default:
      throw new Error('No 3D shape for d' + sides);
  }
}

/**
 * The ten-sided die: a pentagonal trapezohedron. Two rings of five corners and a point on each
 * end; the point height is solved so every kite-shaped face is flat.
 */
function trapezohedron(): Vec3[] {
  const ring = 1;
  const a = 0.105; // ring height above/below the middle
  const upper = (i: number): Vec3 => [
    ring * Math.cos((i * 2 * Math.PI) / 5),
    ring * Math.sin((i * 2 * Math.PI) / 5),
    a,
  ];
  const lower = (i: number): Vec3 => [
    ring * Math.cos(((i * 2 + 1) * Math.PI) / 5),
    ring * Math.sin(((i * 2 + 1) * Math.PI) / 5),
    -a,
  ];
  // Coplanar test for (top, upper0, lower0, upper1) is linear in the apex height h.
  const det = (h: number) => {
    const t: Vec3 = [0, 0, h];
    const u0 = upper(0);
    const l0 = lower(0);
    const u1 = upper(1);
    return dot(sub(l0, t), cross(sub(u0, t), sub(u1, t)));
  };
  const d0 = det(0);
  const d1 = det(1);
  const h = -d0 / (d1 - d0);
  const v: Vec3[] = [
    [0, 0, h],
    [0, 0, -h],
  ];
  for (let i = 0; i < 5; i++) v.push(upper(i));
  for (let i = 0; i < 5; i++) v.push(lower(i));
  return v;
}

/** Groups corners into the flat faces of a convex solid, wound counter-clockwise from outside. */
function findFaces(vertices: Vec3[]): number[][] {
  const eps = 1e-6;
  const seen = new Set<string>();
  const faces: number[][] = [];
  const n = vertices.length;
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++)
      for (let k = j + 1; k < n; k++) {
        const nrm = cross(sub(vertices[j]!, vertices[i]!), sub(vertices[k]!, vertices[i]!));
        if (length(nrm) < eps) continue;
        const unit = normalize(nrm);
        const d = dot(unit, vertices[i]!);
        let above = 0;
        let below = 0;
        const on: number[] = [];
        for (let m = 0; m < n; m++) {
          const s = dot(unit, vertices[m]!) - d;
          if (Math.abs(s) < 1e-5) on.push(m);
          else if (s > 0) above++;
          else below++;
        }
        if (above > 0 && below > 0) continue;
        const key = on.join(',');
        if (seen.has(key)) continue;
        seen.add(key);
        const outward = above > 0 ? scale(unit, -1) : unit;
        const c = scale(
          on.reduce<Vec3>((acc, m) => add(acc, vertices[m]!), [0, 0, 0]),
          1 / on.length,
        );
        const e1 = normalize(sub(vertices[on[0]!]!, c));
        const e2 = cross(outward, e1);
        on.sort((p, q) => {
          const vp = sub(vertices[p]!, c);
          const vq = sub(vertices[q]!, c);
          return Math.atan2(dot(vp, e2), dot(vp, e1)) - Math.atan2(dot(vq, e2), dot(vq, e1));
        });
        faces.push(on);
      }
  return faces;
}

const cache = new Map<number, Polyhedron>();

/** The die with `sides` faces (4, 6, 8, 10, 12 or 20), scaled so its corners sit at radius 1. */
export function polyhedron(sides: number): Polyhedron {
  const hit = cache.get(sides);
  if (hit) return hit;
  const raw = corners(sides);
  const radius = Math.max(...raw.map(length));
  const vertices = raw.map((v) => scale(v, 1 / radius));
  const faces: Face[] = findFaces(vertices).map((indices) => {
    const pts = indices.map((i) => vertices[i]!);
    const center = scale(
      pts.reduce<Vec3>((acc, p) => add(acc, p), [0, 0, 0]),
      1 / pts.length,
    );
    const normal = normalize(cross(sub(pts[1]!, pts[0]!), sub(pts[2]!, pts[0]!)));
    // Edge distances give the largest circle that fits in the face.
    let inradius = Infinity;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i]!;
      const q = pts[(i + 1) % pts.length]!;
      const edge = normalize(sub(q, p));
      const toCenter = sub(center, p);
      inradius = Math.min(inradius, length(sub(toCenter, scale(edge, dot(toCenter, edge)))));
    }
    return {
      indices,
      normal,
      center,
      distance: dot(normal, center),
      inradius,
      up: normalize(sub(pts[0]!, center)),
    };
  });
  const result = { sides, vertices, faces };
  cache.set(sides, result);
  return result;
}

export interface FaceLabel {
  /** The roll value this face stands for (1 .. sides). */
  value: number;
  /** What is printed on it. */
  text: string;
}

/** What is printed for `value` on a die with `n` faces. */
export function labelText(value: number, n: number, tens = false): string {
  if (tens) return value === 10 ? '00' : String(value * 10);
  return value === 10 && n === 10 ? '0' : String(value);
}

/**
 * The number on each face: opposite faces add up to sides + 1 like a real die, and a ten-sided die
 * prints 10 as "0". With `tens` the faces read 10, 20 ... 90, 00 (the percentile die).
 */
export function faceLabels(poly: Polyhedron, tens = false): FaceLabel[] {
  const n = poly.faces.length;
  const labels: (number | null)[] = Array(n).fill(null);
  let next = 1;
  for (let i = 0; i < n; i++) {
    if (labels[i] !== null) continue;
    labels[i] = next;
    const opposite = poly.faces.findIndex(
      (f, j) => j !== i && labels[j] === null && dot(f.normal, poly.faces[i]!.normal) < -0.999,
    );
    if (opposite >= 0) labels[opposite] = n + 1 - next;
    next++;
  }
  return labels.map((v) => ({ value: v!, text: labelText(v!, n, tens) }));
}

/**
 * Renumber the faces so that face `upIndex` (the one the physics left on top) shows `value`.
 * Two numbers swap places, together with their opposites, so the die stays a valid die.
 */
export function relabel(
  poly: Polyhedron,
  labels: FaceLabel[],
  upIndex: number,
  value: number,
  tens = false,
): FaceLabel[] {
  const n = labels.length;
  const a = labels[upIndex]!.value;
  if (a === value) return labels;
  const map = new Map<number, number>();
  map.set(value, a);
  map.set(a, value);
  const hasOpposites = poly.faces.some(
    (f, j) => j !== 0 && dot(f.normal, poly.faces[0]!.normal) < -0.999,
  );
  if (hasOpposites) {
    const v2 = n + 1 - value;
    const a2 = n + 1 - a;
    if (!map.has(v2) && !map.has(a2)) {
      map.set(v2, a2);
      map.set(a2, v2);
    }
  }
  return labels.map((l) => {
    const v = map.get(l.value) ?? l.value;
    return { value: v, text: labelText(v, n, tens) };
  });
}

/** Index of the face that shows `value`. */
export function faceFor(labels: FaceLabel[], value: number): number {
  const i = labels.findIndex((l) => l.value === value);
  return i >= 0 ? i : 0;
}

/**
 * The four-sided die is read at its corners, not its faces: every face carries three numbers, one
 * near each corner, and the number at the corner pointing up is the result. Returns the number of
 * each corner, with `value` on the corner `apex` (the one that ended up on top).
 */
export function d4CornerValues(apex: number, value: number): number[] {
  const rest = [1, 2, 3, 4].filter((v) => v !== value);
  const out: number[] = [];
  for (let i = 0, k = 0; i < 4; i++) out.push(i === apex ? value : rest[k++]!);
  return out;
}
