import { create } from 'zustand';

import type { RollResult } from '@/rules/dice/types';

export type RollMode = 'normal' | 'adv' | 'dis';

export interface TrayRoll {
  /** Increments on every roll so the screen can announce repeats of the same result. */
  seq: number;
  label: string;
  result: RollResult;
}

interface DiceTrayState {
  mode: RollMode;
  expression: string;
  last: TrayRoll | null;
  setMode: (mode: RollMode) => void;
  setExpression: (expression: string) => void;
  setLast: (roll: Omit<TrayRoll, 'seq'>) => void;
}

/** Session-only state for the dice screen (not persisted). */
export const useDiceTray = create<DiceTrayState>()((set) => ({
  mode: 'normal',
  expression: '',
  last: null,
  setMode: (mode) => set({ mode }),
  setExpression: (expression) => set({ expression }),
  setLast: (roll) => set((s) => ({ last: { ...roll, seq: (s.last?.seq ?? 0) + 1 } })),
}));
