import { create } from 'zustand';

import { stageFromResult, type StageRoll } from '@/features/dice/stage';
import type { RollResult } from '@/rules/dice/types';

interface DiceStageState {
  /** The roll being shown on screen, or null when nothing is. */
  roll: StageRoll | null;
  show: (result: RollResult, label?: string) => void;
  dismiss: () => void;
}

/** What the dice on screen show. Not saved: it only lives while a roll is on screen. */
export const useDiceStage = create<DiceStageState>()((set) => ({
  roll: null,
  show: (result, label = '') => set({ roll: stageFromResult(result, label) }),
  dismiss: () => set({ roll: null }),
}));
