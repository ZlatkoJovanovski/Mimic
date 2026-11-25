import { createShakeDetector, type Sample } from './shake';

const still = (t: number): Sample => ({ x: 0, y: 0, z: 1, t });
const jolt = (t: number): Sample => ({ x: 2.5, y: 0.5, z: 1.5, t }); // about 3 g

const feed = (detect: (s: Sample) => boolean, samples: Sample[]) => samples.map(detect);

describe('createShakeDetector', () => {
  it('ignores a phone lying still or being carried gently', () => {
    const detect = createShakeDetector();
    const out = feed(
      detect,
      Array.from({ length: 50 }, (_, i) => ({ x: 0.1, y: 0.2, z: 1.1, t: i * 80 })),
    );
    expect(out.some(Boolean)).toBe(false);
  });

  it('ignores a single bump', () => {
    const detect = createShakeDetector();
    expect(feed(detect, [still(0), jolt(100), still(200), still(300)]).some(Boolean)).toBe(false);
  });

  it('fires after several hard jolts close together, once', () => {
    const detect = createShakeDetector();
    const out = feed(detect, [still(0), jolt(100), jolt(220), jolt(340), jolt(460), jolt(580)]);
    expect(out.filter(Boolean)).toHaveLength(1);
    expect(out[3]).toBe(true);
  });

  it('does not fire when the jolts are far apart', () => {
    const detect = createShakeDetector();
    expect(feed(detect, [jolt(0), jolt(1000), jolt(2000), jolt(3000)]).some(Boolean)).toBe(false);
  });

  it('counts samples that arrive almost together as one jolt', () => {
    const detect = createShakeDetector();
    expect(feed(detect, [jolt(0), jolt(20), jolt(40), jolt(60)]).some(Boolean)).toBe(false);
  });

  it('waits before it can fire again', () => {
    const detect = createShakeDetector({ cooldownMs: 1000 });
    const first = feed(detect, [jolt(0), jolt(120), jolt(240)]);
    expect(first[2]).toBe(true);
    expect(feed(detect, [jolt(400), jolt(520), jolt(640)]).some(Boolean)).toBe(false);
    expect(feed(detect, [jolt(1300), jolt(1420), jolt(1540)])[2]).toBe(true);
  });
});
