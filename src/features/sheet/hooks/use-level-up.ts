import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getSrdDb } from '@/db/srd/client';
import { listClasses } from '@/db/srd/repos/classes';
import { getUserDb } from '@/db/user/client';
import { applyLevelUp, type LevelUpApply } from '@/db/user/repos/level-up';
import { characterKeys } from '@/features/characters/keys';
import { ABILITY_KEYS } from '@/domain/enums';
import { planLevelUp, type LevelUpPlan } from '@/rules/level-up';

import { loadLevelUpInput } from '../level-up-data';
import type { SheetData } from './use-character-sheet';

export interface ClassPlan {
  classIndex: string;
  name: string;
  plan: LevelUpPlan;
  /** The character already has levels in this class. */
  current: boolean;
}

/** What gaining a level in each of the 12 classes would involve (existing classes first). */
export function useLevelUpPlans(sheetData: SheetData | null | undefined) {
  return useQuery<ClassPlan[]>({
    queryKey: [
      'level-up-plans',
      sheetData?.aggregate.character.id,
      sheetData?.aggregate.character.updatedAt,
    ],
    enabled: !!sheetData,
    queryFn: () => {
      const { snapshot, sheet } = sheetData!;
      const scores = Object.fromEntries(
        ABILITY_KEYS.map((a) => [a, sheet.abilities[a].score.value]),
      ) as Record<(typeof ABILITY_KEYS)[number], number>;
      const owned = new Set(snapshot.classes.map((c) => c.classIndex));
      return listClasses(getSrdDb())
        .map((c) => ({
          classIndex: c.index,
          name: c.name,
          current: owned.has(c.index),
          plan: planLevelUp(loadLevelUpInput(getSrdDb(), snapshot, scores, c.index)),
        }))
        .sort((a, b) => Number(b.current) - Number(a.current) || a.name.localeCompare(b.name));
    },
    staleTime: Infinity,
  });
}

export function useApplyLevelUp(characterId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: LevelUpApply) => applyLevelUp(getUserDb(), characterId, input),
    onSuccess: () => client.invalidateQueries({ queryKey: characterKeys.all }),
  });
}
