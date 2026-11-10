import { randomUUID } from 'expo-crypto';

import { setIdGenerator } from '@/domain/ids';

/** Use the platform's secure random UUID for all new ids. Called once at app startup. */
export function installIdGenerator(): void {
  setIdGenerator(() => randomUUID());
}
