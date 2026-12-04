/**
 * The path of a thrown die, as plain functions of time: it flies in from the side, bounces on the
 * table, slows down and spins less and less until it lies still on its result. Pure and tested;
 * the 3D scene only applies these numbers.
 */
export const THROW_SECONDS = 1.7;

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const easeOutCubic = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);

export interface Throw {
  /** Start and rest position on the table (y is up). */
  from: [number, number];
  to: [number, number];
  /** Seconds to wait before this die is thrown. */
  delay: number;
  /** Spin: turns about a random axis that fade to nothing as the die settles. */
  axis: [number, number, number];
  turns: number;
  /** How high the first bounce is. */
  bounce: number;
}

export interface Pose {
  x: number;
  z: number;
  /** Height of the die's lowest point above the table. */
  lift: number;
  /** Angle left to turn about `axis` before the die rests on its result (radians). */
  spin: number;
  settled: boolean;
}

/** Where the die is, and how far it still has to turn, `t` seconds after the throw started. */
export function poseAt(throwing: Throw, t: number): Pose {
  const q = clamp01((t - throwing.delay) / THROW_SECONDS);
  const p = easeOutCubic(q);
  const x = throwing.from[0] + (throwing.to[0] - throwing.from[0]) * p;
  const z = throwing.from[1] + (throwing.to[1] - throwing.from[1]) * p;
  // Bounces get lower and quicker; the die is on the table at the end.
  const lift =
    throwing.bounce * Math.abs(Math.sin(Math.PI * (0.6 + 2.6 * q))) * Math.pow(1 - q, 1.6);
  const spin = throwing.turns * 2 * Math.PI * Math.pow(1 - q, 2.2);
  return { x, z, lift: q >= 1 ? 0 : lift, spin: q >= 1 ? 0 : spin, settled: q >= 1 };
}

/** Table positions for `count` dice in rows of up to `perRow`, centred on the origin. */
export function layout(count: number, perRow = 4, spacing = 2.5): [number, number][] {
  const rows = Math.ceil(count / perRow);
  const out: [number, number][] = [];
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / perRow);
    const inRow = Math.min(perRow, count - row * perRow);
    const col = i % perRow;
    out.push([(col - (inRow - 1) / 2) * spacing, (row - (rows - 1) / 2) * spacing]);
  }
  return out;
}
