import { useMutation, useQueryClient } from '@tanstack/react-query';

import { getUserDb } from '@/db/user/client';
import { setCondition, updateCharacter } from '@/db/user/repos/characters';
import type { CharacterPatch } from '@/domain/character';
import { characterKeys } from '@/features/characters/keys';
import type { HpState } from '@/rules/death-saves';

import type { SheetData } from './use-character-sheet';

/** Apply a character patch to cached sheet data right away, so the UI updates before the write finishes. */
function optimistic(
  data: SheetData | null | undefined,
  patch: CharacterPatch,
): SheetData | null | undefined {
  if (!data) return data;
  const c = { ...data.aggregate.character, ...patch } as SheetData['aggregate']['character'];
  return {
    ...data,
    aggregate: { ...data.aggregate, character: c },
    sheet: {
      ...data.sheet,
      hp: {
        ...data.sheet.hp,
        current: c.hpCurrent,
        temp: c.hpTemp,
      },
    },
  };
}

/** Hit point, death save, condition, exhaustion and inspiration writes for one character. */
export function useSheetActions(id: string) {
  const client = useQueryClient();
  const sheetKey = [...characterKeys.detail(id), 'sheet'] as const;

  const patchMutation = useMutation({
    mutationFn: async (patch: CharacterPatch) => updateCharacter(getUserDb(), id, patch),
    onMutate: async (patch) => {
      await client.cancelQueries({ queryKey: sheetKey });
      const previous = client.getQueriesData<SheetData | null>({ queryKey: sheetKey });
      client.setQueriesData<SheetData | null>({ queryKey: sheetKey }, (old) =>
        optimistic(old, patch),
      );
      return { previous };
    },
    onError: (_e, _patch, ctx) =>
      ctx?.previous.forEach(([key, data]) => client.setQueryData(key, data)),
    onSettled: () => client.invalidateQueries({ queryKey: characterKeys.all }),
  });

  const conditionMutation = useMutation({
    mutationFn: async ({ ref, on }: { ref: string; on: boolean }) =>
      setCondition(getUserDb(), id, ref, on),
    onSettled: () => client.invalidateQueries({ queryKey: characterKeys.all }),
  });

  return {
    /** Save the result of a damage, healing, temp HP or death save change. */
    setHp: (s: HpState) =>
      patchMutation.mutate({
        hpCurrent: s.current,
        hpTemp: s.temp,
        deathSuccess: s.deathSuccess,
        deathFail: s.deathFail,
      }),
    setExhaustion: (level: number) => patchMutation.mutate({ exhaustion: level }),
    setInspiration: (on: boolean) => patchMutation.mutate({ inspiration: on ? 1 : 0 }),
    setCondition: (ref: string, on: boolean) => conditionMutation.mutate({ ref, on }),
  };
}
