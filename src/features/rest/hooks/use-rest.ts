import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { getSrdDb } from '@/db/srd/client';
import { getUserDb } from '@/db/user/client';
import { applyRest, setResource, type ResourceRef } from '@/db/user/repos/resources';
import { characterKeys } from '@/features/characters/keys';
import type { SheetData } from '@/features/sheet/hooks/use-character-sheet';
import type { RestPlan } from '@/rules/rest';

import { loadRestData, type RestData } from '../rest-data';

export function useRestData(data: SheetData | null | undefined): RestData | null {
  return useMemo(() => (data ? loadRestData(getSrdDb(), data) : null), [data]);
}

export function useRestActions(characterId: string) {
  const client = useQueryClient();
  const onSuccess = () => client.invalidateQueries({ queryKey: characterKeys.all });

  const resource = useMutation({
    mutationFn: async (v: { def: ResourceRef; current: number }) =>
      setResource(getUserDb(), characterId, v.def, v.current),
    onSuccess,
  });
  const rest = useMutation({
    mutationFn: async (v: { kind: 'short' | 'long'; plan: RestPlan; defs: ResourceRef[] }) =>
      applyRest(getUserDb(), characterId, v.kind, v.plan, v.defs),
    onSuccess,
  });
  return { resource, rest };
}
