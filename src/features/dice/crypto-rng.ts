import { getRandomValues } from 'expo-crypto';

import { createRng } from '@/rules/dice/rng';

const buffer = new Uint32Array(1);

/** Cryptographically secure dice randomness (rejection sampling over expo-crypto). */
export const cryptoRng = createRng(() => getRandomValues(buffer)[0]!);
