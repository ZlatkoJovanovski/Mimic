import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';

import { getUserDb } from '@/db/user/client';
import { addRoll, clearRolls, listRolls } from '@/db/user/repos/rolls';
import { rollDice } from '@/rules/dice/roll';
import type { RollResult } from '@/rules/dice/types';
import { useDiceStage } from '@/stores/dice-stage';
import { useDiceTray, type RollMode } from '@/stores/dice-tray';
import { useSettings } from '@/stores/settings';

import { cryptoRng } from '../crypto-rng';

export const rollKeys = { all: ['rolls'] as const };

export interface RollRequest {
  expression: string;
  label?: string;
  characterId?: string | null;
  /** Add advantage or disadvantage to a single d20 expression. */
  mode?: RollMode;
}

/** The expression with `adv`/`dis` appended, unless it already has one. */
export function withMode(expression: string, mode: RollMode = 'normal'): string {
  if (mode === 'normal' || /\b(adv|dis)\s*$/i.test(expression)) return expression;
  return `${expression.trim()} ${mode}`;
}

/** Roll, save to the history and show the result. Throws ParseError for a bad expression. */
export function performRoll(req: RollRequest): RollResult {
  const result = rollDice(withMode(req.expression, req.mode), cryptoRng);
  addRoll(getUserDb(), { result, label: req.label, characterId: req.characterId });
  useDiceTray.getState().setLast({ label: req.label ?? '', result });
  if (useSettings.getState().diceAnimation) useDiceStage.getState().show(result, req.label);
  if (useSettings.getState().diceHaptics) {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }
  return result;
}

export function useRoll() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (req: RollRequest) => performRoll(req),
    onSuccess: () => client.invalidateQueries({ queryKey: rollKeys.all }),
  });
}

export function useRollHistory(characterId?: string) {
  return useQuery({
    queryKey: [...rollKeys.all, characterId ?? 'all'],
    queryFn: () => listRolls(getUserDb(), { characterId, limit: 50 }),
  });
}

export function useClearRolls() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async () => clearRolls(getUserDb()),
    onSuccess: () => client.invalidateQueries({ queryKey: rollKeys.all }),
  });
}
