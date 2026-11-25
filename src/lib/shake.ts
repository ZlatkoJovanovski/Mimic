/**
 * Shake detection from accelerometer samples (in g, gravity included: a phone lying still reads
 * about 1). A shake is several hard jolts in a short time, so a bump or a step does not count.
 * Pure: the sensor lives in the hook that feeds this.
 */
export interface Sample {
  x: number;
  y: number;
  z: number;
  /** Milliseconds, any clock that only goes forward. */
  t: number;
}

export interface ShakeOptions {
  /** How far the reading must be from 1 g to count as a jolt. */
  threshold?: number;
  /** Jolts needed inside the window. */
  jolts?: number;
  windowMs?: number;
  /** Jolts closer together than this are one jolt. */
  minGapMs?: number;
  /** After a shake, ignore everything for this long. */
  cooldownMs?: number;
}

export function createShakeDetector(options: ShakeOptions = {}): (sample: Sample) => boolean {
  const { threshold = 1.3, jolts = 3, windowMs = 900, minGapMs = 90, cooldownMs = 1500 } = options;
  let times: number[] = [];
  let quietUntil = -Infinity;

  return ({ x, y, z, t }) => {
    if (t < quietUntil) return false;
    const strength = Math.abs(Math.hypot(x, y, z) - 1);
    if (strength < threshold) return false;
    const last = times[times.length - 1];
    if (last !== undefined && t - last < minGapMs) return false;
    times = [...times.filter((at) => t - at <= windowMs), t];
    if (times.length < jolts) return false;
    times = [];
    quietUntil = t + cooldownMs;
    return true;
  };
}
