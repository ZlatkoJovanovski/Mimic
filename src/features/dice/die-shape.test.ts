import { dieFacets, dieLabel, dieOutline } from './die-shape';

const points = (s: string) => s.split(' ').map((p) => p.split(',').map(Number) as [number, number]);

describe('die outlines', () => {
  it.each([4, 6, 8, 10, 12, 20, 100, 7])('d%i fits in the 100 x 100 box', (sides) => {
    const pts = points(dieOutline(sides));
    expect(pts.length).toBeGreaterThanOrEqual(3);
    for (const [x, y] of pts) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(100);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(100);
    }
  });

  it('has the number of corners the die suggests', () => {
    expect(points(dieOutline(4))).toHaveLength(3);
    expect(points(dieOutline(6))).toHaveLength(4);
    expect(points(dieOutline(8))).toHaveLength(4);
    expect(points(dieOutline(10))).toHaveLength(4);
    expect(points(dieOutline(12))).toHaveLength(5);
    expect(points(dieOutline(20))).toHaveLength(6);
  });

  it('only the d20 has inner facet lines', () => {
    expect(dieFacets(20).length).toBeGreaterThan(0);
    expect(dieFacets(6)).toEqual([]);
  });

  it('names dice', () => {
    expect(dieLabel(20)).toBe('d20');
    expect(dieLabel(100)).toBe('d%');
  });
});
