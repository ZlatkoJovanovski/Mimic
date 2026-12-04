import type { ComponentType } from 'react';

import type { DieSpec, SceneColors } from './engine';

export interface Dice3DProps {
  specs: DieSpec[];
  colors: SceneColors;
  instant: boolean;
  onError: () => void;
  onSettled?: () => void;
}

/**
 * The 3D dice view, or null when the graphics library cannot be loaded on this device. Loaded on
 * demand so a problem there can never stop the rest of the app from starting.
 */
export function loadDice3D(): ComponentType<Dice3DProps> | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require('./Dice3D') as { Dice3D: ComponentType<Dice3DProps> }).Dice3D;
  } catch (e) {
    console.warn('[dice3d] could not load the 3D view', e);
    return null;
  }
}
