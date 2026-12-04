/**
 * A small rigid-body simulation for thrown dice: gravity, bouncing on a table with walls, friction
 * and dice knocking into each other. It runs once, up front, and records every frame; the scene
 * then just plays the recording back. Which face ends up on top is whatever the physics says, and
 * the numbers on the faces are arranged afterwards so that face shows the rolled value.
 * Pure maths (no 3D library), so it is unit tested.
 */
import type { Polyhedron, Vec3 } from './polyhedra';

export type Quat = [number, number, number, number]; // x, y, z, w

export interface Frame {
  pos: Vec3;
  quat: Quat;
}

export interface SimOptions {
  /** Half the size of the tray (x and z). */
  halfX: number;
  halfZ: number;
  /** Circumradius of the dice in world units. */
  size: number;
  /** Random source in [0, 1); injectable for tests. */
  random?: () => number;
}

export interface DieTrack {
  frames: Frame[];
  /** Index (into `polyhedron.faces`) of the face that ended up on top. */
  upFace: number;
  /** Four-sided dice only: the corner pointing up (the result), else -1. `upFace` is then the face lying down. */
  apex: number;
}

export const FPS = 60;
const STEPS_PER_FRAME = 3;
const DT = 1 / FPS / STEPS_PER_FRAME;
const GRAVITY = 38;
const RESTITUTION = 0.32;
const WALL_RESTITUTION = 0.45;
const FRICTION = 0.5;
const MAX_SECONDS = 4.5;
/** 1 / (moment of inertia) of a unit-mass die; roughly a ball of radius 0.65. */
const INV_INERTIA = 1 / (0.4 * 0.65 * 0.65);

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const len = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);

export function quatMul(a: Quat, b: Quat): Quat {
  return [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ];
}

export function quatNormalize(q: Quat): Quat {
  const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
}

export function rotate(q: Quat, v: Vec3): Vec3 {
  // v' = v + 2w(u x v) + 2 u x (u x v), with u the vector part of q.
  const u: Vec3 = [q[0], q[1], q[2]];
  const t = mul(cross(u, v), 2);
  return add(add(v, mul(t, q[3])), cross(u, t));
}

/** The shortest rotation taking unit vector `from` to unit vector `to`. */
export function quatBetween(from: Vec3, to: Vec3): Quat {
  const d = dot(from, to);
  if (d < -0.999999) {
    // Opposite: turn half a circle about any axis perpendicular to `from`.
    const axis = Math.abs(from[0]) < 0.9 ? cross(from, [1, 0, 0]) : cross(from, [0, 1, 0]);
    const l = len(axis);
    return [axis[0] / l, axis[1] / l, axis[2] / l, 0];
  }
  const c = cross(from, to);
  return quatNormalize([c[0], c[1], c[2], 1 + d]);
}

export function slerp(a: Quat, b: Quat, t: number): Quat {
  let [bx, by, bz, bw] = b;
  let cos = a[0] * bx + a[1] * by + a[2] * bz + a[3] * bw;
  if (cos < 0) {
    cos = -cos;
    bx = -bx;
    by = -by;
    bz = -bz;
    bw = -bw;
  }
  if (cos > 0.9995) {
    return quatNormalize([
      a[0] + (bx - a[0]) * t,
      a[1] + (by - a[1]) * t,
      a[2] + (bz - a[2]) * t,
      a[3] + (bw - a[3]) * t,
    ]);
  }
  const theta = Math.acos(cos);
  const s = Math.sin(theta);
  const wa = Math.sin((1 - t) * theta) / s;
  const wb = Math.sin(t * theta) / s;
  return [a[0] * wa + bx * wb, a[1] * wa + by * wb, a[2] * wa + bz * wb, a[3] * wa + bw * wb];
}

interface Body {
  pos: Vec3;
  vel: Vec3;
  quat: Quat;
  spin: Vec3;
  asleep: number;
}

interface Plane {
  normal: Vec3;
  /** Points p with dot(normal, p) >= offset are inside. */
  offset: number;
  restitution: number;
}

function planes(halfX: number, halfZ: number): Plane[] {
  return [
    { normal: [0, 1, 0], offset: 0, restitution: RESTITUTION },
    { normal: [1, 0, 0], offset: -halfX, restitution: WALL_RESTITUTION },
    { normal: [-1, 0, 0], offset: -halfX, restitution: WALL_RESTITUTION },
    { normal: [0, 0, 1], offset: -halfZ, restitution: WALL_RESTITUTION },
    { normal: [0, 0, -1], offset: -halfZ, restitution: WALL_RESTITUTION },
  ];
}

function collide(body: Body, corners: Vec3[], plane: Plane) {
  let deepest = 0;
  for (const corner of corners) {
    const r = rotate(body.quat, corner);
    const world = add(body.pos, r);
    const depth = plane.offset - dot(plane.normal, world);
    if (depth <= 0) continue;
    deepest = Math.max(deepest, depth);
    const contact = add(body.vel, cross(body.spin, r));
    const approach = dot(contact, plane.normal);
    if (approach >= 0) continue;
    const rn = cross(r, plane.normal);
    const e = approach > -1.2 ? 0 : plane.restitution;
    const jn = (-(1 + e) * approach) / (1 + INV_INERTIA * dot(rn, rn));
    body.vel = add(body.vel, mul(plane.normal, jn));
    body.spin = add(body.spin, mul(cross(r, mul(plane.normal, jn)), INV_INERTIA));
    // Friction along the surface, never more than the normal push allows.
    const after = add(body.vel, cross(body.spin, r));
    const slide = sub(after, mul(plane.normal, dot(after, plane.normal)));
    const speed = len(slide);
    if (speed > 1e-6) {
      const dir = mul(slide, 1 / speed);
      const rt = cross(r, dir);
      const jt = Math.min(speed / (1 + INV_INERTIA * dot(rt, rt)), FRICTION * jn);
      body.vel = sub(body.vel, mul(dir, jt));
      body.spin = sub(body.spin, mul(cross(r, mul(dir, jt)), INV_INERTIA));
    }
  }
  if (deepest > 0) body.pos = add(body.pos, mul(plane.normal, deepest));
}

function lowestCorner(q: Quat, corners: Vec3[]): number {
  let low = Infinity;
  for (const c of corners) low = Math.min(low, rotate(q, c)[1]);
  return low;
}

/** The face whose normal points most nearly up when the die has orientation `q`. */
/** The face lying on the table (its normal points most nearly down). */
export function bottomFace(poly: Polyhedron, q: Quat): number {
  let best = 0;
  let bestDown = Infinity;
  poly.faces.forEach((f, i) => {
    const y = rotate(q, f.normal)[1];
    if (y < bestDown) {
      bestDown = y;
      best = i;
    }
  });
  return best;
}

export function topFace(poly: Polyhedron, q: Quat): number {
  let best = 0;
  let bestUp = -Infinity;
  poly.faces.forEach((f, i) => {
    const up = rotate(q, f.normal)[1];
    if (up > bestUp) {
      bestUp = up;
      best = i;
    }
  });
  return best;
}

/**
 * Throw `polys.length` dice from the left side of the tray and record the frames until they have
 * all come to rest. Every track has the same number of frames.
 */
export function simulateThrow(polys: Polyhedron[], opts: SimOptions): DieTrack[] {
  const random = opts.random ?? Math.random;
  const rnd = (a: number, b: number) => a + random() * (b - a);
  const walls = planes(opts.halfX, opts.halfZ);
  const cornersOf = polys.map((p) => p.vertices.map((v) => mul(v, opts.size)));
  const n = polys.length;

  const bodies: Body[] = polys.map((_, i) => {
    const lane = n === 1 ? 0 : (i / (n - 1) - 0.5) * 2;
    const axis = quatNormalize([rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)]);
    return {
      pos: [-opts.halfX + 0.9 + rnd(0, 0.6), 3 + rnd(0, 1.6) + i * 0.15, lane * opts.halfZ * 0.7],
      vel: [rnd(11, 16), rnd(-2, 1), rnd(-3.5, 3.5)],
      quat: axis,
      spin: [rnd(-1, 1) * 18, rnd(-1, 1) * 18, rnd(-1, 1) * 18],
      asleep: 0,
    };
  });

  const tracks: DieTrack[] = polys.map(() => ({ frames: [], upFace: 0, apex: -1 }));
  const record = () =>
    bodies.forEach((b, i) =>
      tracks[i]!.frames.push({ pos: [...b.pos] as Vec3, quat: [...b.quat] as Quat }),
    );
  record();

  const reach = opts.size * 0.78;
  const maxSteps = Math.floor(MAX_SECONDS / DT);
  for (let step = 1; step <= maxSteps; step++) {
    bodies.forEach((b, i) => {
      b.vel = [b.vel[0], b.vel[1] - GRAVITY * DT, b.vel[2]];
      // A little air and rolling drag so the dice do come to rest.
      b.spin = mul(b.spin, 1 - 0.35 * DT);
      b.pos = add(b.pos, mul(b.vel, DT));
      const w = b.spin;
      b.quat = quatNormalize(
        quatMul([w[0] * DT * 0.5, w[1] * DT * 0.5, w[2] * DT * 0.5, 0], b.quat).map(
          (c, k) => b.quat[k]! + c,
        ) as Quat,
      );
      for (const plane of walls) collide(b, cornersOf[i]!, plane);
    });
    // Dice bump into each other: treat them as balls and swap the speed along the line between them.
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const d = sub(bodies[j]!.pos, bodies[i]!.pos);
        const dist = len(d);
        if (dist >= reach * 2 || dist < 1e-6) continue;
        const nrm = mul(d, 1 / dist);
        const push = (reach * 2 - dist) / 2;
        bodies[i]!.pos = sub(bodies[i]!.pos, mul(nrm, push));
        bodies[j]!.pos = add(bodies[j]!.pos, mul(nrm, push));
        const approach = dot(sub(bodies[i]!.vel, bodies[j]!.vel), nrm);
        if (approach > 0) {
          const j1 = (approach * (1 + 0.4)) / 2;
          bodies[i]!.vel = sub(bodies[i]!.vel, mul(nrm, j1));
          bodies[j]!.vel = add(bodies[j]!.vel, mul(nrm, j1));
        }
      }
    if (step % STEPS_PER_FRAME === 0) record();

    let allAsleep = true;
    bodies.forEach((b, i) => {
      const still = len(b.vel) < 0.35 && len(b.spin) < 0.9;
      const grounded = lowestCorner(b.quat, cornersOf[i]!) + b.pos[1] < 0.03;
      b.asleep = still && grounded ? b.asleep + 1 : 0;
      if (b.asleep < 0.25 / DT) allAsleep = false;
    });
    if (allAsleep) break;
  }

  // Settle each die flat on its top face (they can end a few degrees off), over a few frames.
  bodies.forEach((b, i) => {
    const poly = polys[i]!;
    // A four-sided die rests on a face with a corner up; every other die has a face up.
    const d4 = poly.sides === 4;
    const face = d4 ? bottomFace(poly, b.quat) : topFace(poly, b.quat);
    tracks[i]!.upFace = face;
    if (d4) {
      const onTable = poly.faces[face]!.indices;
      tracks[i]!.apex = poly.vertices.findIndex((_, k) => !onTable.includes(k));
    }
    const normal = rotate(b.quat, poly.faces[face]!.normal);
    const flat = quatNormalize(
      quatMul(quatBetween(normal, d4 ? [0, -1, 0] : [0, 1, 0]), b.quat),
    ) as Quat;
    const from = tracks[i]!.frames[tracks[i]!.frames.length - 1]!;
    const lowFrom = lowestCorner(from.quat, cornersOf[i]!);
    const lowTo = lowestCorner(flat, cornersOf[i]!);
    for (let k = 1; k <= 8; k++) {
      const t = k / 8;
      const q = slerp(from.quat, flat, t);
      const low = lowFrom + (lowTo - lowFrom) * t;
      tracks[i]!.frames.push({ pos: [from.pos[0], -low, from.pos[2]], quat: q });
    }
  });

  // Equal length, so all the dice can be played back together.
  const longest = Math.max(...tracks.map((t) => t.frames.length));
  for (const track of tracks) {
    const last = track.frames[track.frames.length - 1]!;
    while (track.frames.length < longest) track.frames.push(last);
  }
  return tracks;
}

/** The pose of a track `t` seconds after the throw, blended between recorded frames. */
export function frameAt(track: DieTrack, t: number): Frame {
  const f = Math.min(Math.max(t, 0) * FPS, track.frames.length - 1);
  const i = Math.floor(f);
  const a = track.frames[i]!;
  const b = track.frames[Math.min(i + 1, track.frames.length - 1)]!;
  const k = f - i;
  return {
    pos: [
      a.pos[0] + (b.pos[0] - a.pos[0]) * k,
      a.pos[1] + (b.pos[1] - a.pos[1]) * k,
      a.pos[2] + (b.pos[2] - a.pos[2]) * k,
    ],
    quat: slerp(a.quat, b.quat, k),
  };
}

/** How long the recorded throw lasts, in seconds. */
export const durationOf = (tracks: DieTrack[]): number =>
  ((tracks[0]?.frames.length ?? 1) - 1) / FPS;
