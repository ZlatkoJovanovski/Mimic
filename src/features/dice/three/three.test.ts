import { durationOf, frameAt, rotate, simulateThrow, topFace } from './physics';
import { d4CornerValues, faceFor, faceLabels, polyhedron, relabel } from './polyhedra';
import { specsFor } from './specs';

const FACES: Record<number, [number, number]> = {
  4: [4, 3],
  6: [6, 4],
  8: [8, 3],
  10: [10, 4],
  12: [12, 5],
  20: [20, 3],
};

describe('polyhedra', () => {
  it.each(Object.entries(FACES))('d%s has the right faces', (sides, [count, corners]) => {
    const p = polyhedron(Number(sides));
    expect(p.faces).toHaveLength(count);
    for (const f of p.faces) expect(f.indices).toHaveLength(corners);
  });

  it.each([4, 6, 8, 10, 12, 20])('d%i faces are flat, outward and fit the unit sphere', (sides) => {
    const p = polyhedron(sides);
    for (const v of p.vertices) expect(Math.hypot(...v)).toBeLessThanOrEqual(1.0000001);
    for (const f of p.faces) {
      expect(f.distance).toBeGreaterThan(0.1);
      expect(f.inradius).toBeGreaterThan(0.05);
      for (const i of f.indices) {
        const v = p.vertices[i]!;
        expect(v[0] * f.normal[0] + v[1] * f.normal[1] + v[2] * f.normal[2]).toBeCloseTo(
          f.distance,
          5,
        );
      }
    }
  });

  it('labels every face once, opposite faces adding up to sides + 1', () => {
    for (const sides of [6, 8, 10, 12, 20]) {
      const p = polyhedron(sides);
      const labels = faceLabels(p);
      expect(labels.map((l) => l.value).sort((a, b) => a - b)).toEqual(
        Array.from({ length: sides }, (_, i) => i + 1),
      );
      p.faces.forEach((f, i) => {
        const opposite = p.faces.findIndex(
          (g) =>
            g.normal[0] * f.normal[0] + g.normal[1] * f.normal[1] + g.normal[2] * f.normal[2] <
            -0.999,
        );
        expect(labels[i]!.value + labels[opposite]!.value).toBe(sides + 1);
      });
    }
  });

  it('prints 10 as 0 on the d10, and tens on the percentile die', () => {
    const p = polyhedron(10);
    expect(faceLabels(p)[faceFor(faceLabels(p), 10)]!.text).toBe('0');
    const tens = faceLabels(p, true);
    expect(tens[faceFor(tens, 3)]!.text).toBe('30');
    expect(tens[faceFor(tens, 10)]!.text).toBe('00');
  });

  it('refuses sizes without a real shape', () => {
    expect(() => polyhedron(7)).toThrow();
  });
});

describe('relabelling', () => {
  it('puts the rolled value on the face that landed up and keeps a valid die', () => {
    for (const sides of [4, 6, 8, 10, 12, 20]) {
      const p = polyhedron(sides);
      const base = faceLabels(p);
      for (const up of [0, 1, p.faces.length - 1]) {
        for (const value of [1, 2, sides]) {
          const l = relabel(p, base, up, value);
          expect(l[up]!.value).toBe(value);
          expect(l.map((x) => x.value).sort((x, y) => x - y)).toEqual(
            Array.from({ length: sides }, (_, i) => i + 1),
          );
          if (sides > 4) {
            p.faces.forEach((f, i) => {
              const o = p.faces.findIndex(
                (g) =>
                  g.normal[0] * f.normal[0] +
                    g.normal[1] * f.normal[1] +
                    g.normal[2] * f.normal[2] <
                  -0.999,
              );
              expect(l[i]!.value + l[o]!.value).toBe(sides + 1);
            });
          }
        }
      }
    }
  });
});

describe('d4 corner numbers', () => {
  it('puts the rolled number on the top corner and the other three elsewhere', () => {
    for (let apex = 0; apex < 4; apex++)
      for (let value = 1; value <= 4; value++) {
        const v = d4CornerValues(apex, value);
        expect(v[apex]).toBe(value);
        expect([...v].sort()).toEqual([1, 2, 3, 4]);
      }
  });
});

describe('thrown dice physics', () => {
  const seeded = (seed: number) => () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const opts = { halfX: 4, halfZ: 3, size: 0.95 };

  it.each([4, 6, 8, 10, 12, 20])(
    'a d%i comes to rest flat on the table inside the tray',
    (sides) => {
      for (let seed = 1; seed <= 4; seed++) {
        const poly = polyhedron(sides);
        const [track] = simulateThrow([poly], { ...opts, random: seeded(seed) });
        const last = track!.frames[track!.frames.length - 1]!;
        if (sides === 4) {
          // Resting on a face, one corner pointing up: that corner is the result.
          const down = rotate(last.quat, poly.faces[track!.upFace]!.normal);
          expect(down[1]).toBeLessThan(-0.999);
          expect(track!.apex).toBeGreaterThanOrEqual(0);
          const heights = poly.vertices.map((v) => rotate(last.quat, v)[1]);
          expect(heights.indexOf(Math.max(...heights))).toBe(track!.apex);
        } else {
          // Lying on a face: that face's normal points straight up.
          const up = rotate(last.quat, poly.faces[track!.upFace]!.normal);
          expect(up[1]).toBeGreaterThan(0.999);
          expect(topFace(poly, last.quat)).toBe(track!.upFace);
        }
        let low = Infinity;
        for (const v of poly.vertices)
          low = Math.min(low, last.pos[1] + rotate(last.quat, v)[1] * opts.size);
        expect(low).toBeGreaterThan(-0.02);
        expect(low).toBeLessThan(0.05);
        expect(Math.abs(last.pos[0])).toBeLessThanOrEqual(opts.halfX + 0.2);
        expect(Math.abs(last.pos[2])).toBeLessThanOrEqual(opts.halfZ + 0.2);
        expect(durationOf([track!])).toBeLessThan(6);
      }
    },
  );

  it('throws several dice together, all the same length, without ending inside each other', () => {
    const polys = [20, 20, 6, 8].map(polyhedron);
    const tracks = simulateThrow(polys, { halfX: 5, halfZ: 3.4, size: 0.95, random: seeded(9) });
    expect(new Set(tracks.map((t) => t.frames.length)).size).toBe(1);
    const ends = tracks.map((t) => t.frames[t.frames.length - 1]!.pos);
    for (let i = 0; i < ends.length; i++)
      for (let j = i + 1; j < ends.length; j++)
        expect(Math.hypot(ends[i]![0] - ends[j]![0], ends[i]![2] - ends[j]![2])).toBeGreaterThan(
          0.9,
        );
  });

  it('gives different outcomes for different throws', () => {
    const poly = polyhedron(20);
    const faces = new Set<number>();
    for (let seed = 1; seed <= 12; seed++)
      faces.add(simulateThrow([poly], { ...opts, random: seeded(seed * 7) })[0]!.upFace);
    expect(faces.size).toBeGreaterThan(3);
  });

  it('starts in the air and plays back smoothly', () => {
    const [track] = simulateThrow([polyhedron(20)], { ...opts, random: seeded(3) });
    expect(frameAt(track!, 0).pos[1]).toBeGreaterThan(2);
    const mid = frameAt(track!, 0.5);
    expect(mid.pos[0]).toBeGreaterThan(frameAt(track!, 0).pos[0]);
    expect(frameAt(track!, 99)).toEqual(track!.frames[track!.frames.length - 1]);
  });
});

describe('3D dice for a roll', () => {
  const die = (sides: number, value: number) => ({
    sides,
    value,
    kept: true,
    tint: 'normal' as const,
  });

  it('uses one die per rolled die', () => {
    expect(specsFor([die(20, 17), die(6, 3)])).toHaveLength(2);
  });

  it('turns a d100 into tens and units dice', () => {
    const specs = specsFor([die(100, 37)])!;
    expect(specs).toHaveLength(2);
    expect(specs[0]).toMatchObject({ sides: 10, value: 3, tens: true });
    expect(specs[1]).toMatchObject({ sides: 10, value: 7 });
    expect(specsFor([die(100, 100)])!.map((s) => s.value)).toEqual([10, 10]);
  });

  it('gives up on a die with no shape', () => {
    expect(specsFor([die(7, 3)])).toBeNull();
  });
});
