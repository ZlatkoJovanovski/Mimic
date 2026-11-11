import type { Rng } from './types';

const TWO_32 = 4294967296;

/**
 * An unbiased integer source built on any uniform 32-bit generator, using rejection sampling
 * (draws above the largest multiple of n are discarded, so there is no modulo bias).
 * The production generator is injected from the app layer (crypto-backed); tests use a seed.
 */
export function createRng(randomUint32: () => number): Rng {
  return {
    nextInt(n: number): number {
      if (!Number.isInteger(n) || n < 1 || n > TWO_32) throw new RangeError('Invalid range.');
      const limit = TWO_32 - (TWO_32 % n);
      for (;;) {
        const x = randomUint32();
        if (x < limit) return x % n;
      }
    },
  };
}

/** mulberry32: a small deterministic generator for tests. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };
}

export const seededRng = (seed: number): Rng => createRng(mulberry32(seed));
