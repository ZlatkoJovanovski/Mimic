import { strokeTriangles, textStrokes, textWidth } from './glyphs';
import { THROW_SECONDS, layout, poseAt, type Throw } from './motion';
import { faceFor, faceLabels, polyhedron } from './polyhedra';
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

describe('number strokes', () => {
  it('draws every digit', () => {
    for (const d of '0123456789') expect(textStrokes(d).length).toBeGreaterThan(0);
  });

  it('lays two digits side by side and turns strokes into triangles', () => {
    expect(textWidth('20')).toBeGreaterThan(textWidth('2'));
    const tri = strokeTriangles(textStrokes('20'), 0.15);
    expect(tri.length).toBeGreaterThan(0);
    expect(tri.length % 6).toBe(0);
  });
});

describe('throw motion', () => {
  const t: Throw = {
    from: [-9, 1],
    to: [0, 0],
    delay: 0.1,
    axis: [0, 1, 0],
    turns: 3,
    bounce: 2.5,
  };

  it('starts away from the target, ends exactly on it and lies still', () => {
    const start = poseAt(t, 0);
    expect(start.x).toBe(-9);
    expect(start.settled).toBe(false);
    const end = poseAt(t, 0.1 + THROW_SECONDS);
    expect(end).toMatchObject({ x: 0, z: 0, lift: 0, spin: 0, settled: true });
  });

  it('never goes below the table and bounces lower over time', () => {
    let early = 0;
    let late = 0;
    for (let s = 0; s <= 1; s += 0.01) {
      const p = poseAt(t, 0.1 + s * THROW_SECONDS);
      expect(p.lift).toBeGreaterThanOrEqual(0);
      if (s < 0.5) early = Math.max(early, p.lift);
      else late = Math.max(late, p.lift);
    }
    expect(early).toBeGreaterThan(late);
  });

  it('keeps dice apart on the table', () => {
    const spots = layout(6, 4, 2.5);
    expect(new Set(spots.map((s) => s.join(','))).size).toBe(6);
    expect(layout(1)[0]).toEqual([0, 0]);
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
