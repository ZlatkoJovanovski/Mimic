import { useMutation, useQueryClient } from '@tanstack/react-query';

import { getUserDb } from '@/db/user/client';
import { addModifier, deleteModifier, setModifierActive } from '@/db/user/repos/modifiers';
import { characterKeys } from '@/features/characters/keys';

import type { ModifierForm } from '../modifier-form';

/** Create, switch on/off and delete manual modifiers; every change refreshes the sheet numbers. */
export function useModifierActions(characterId: string) {
  const client = useQueryClient();
  const done = () => client.invalidateQueries({ queryKey: characterKeys.all });
  const add = useMutation({
    mutationFn: async (input: ModifierForm) => addModifier(getUserDb(), characterId, input),
    onSuccess: done,
  });
  const toggle = useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) =>
      setModifierActive(getUserDb(), characterId, id, active),
    onSuccess: done,
  });
  const remove = useMutation({
    mutationFn: async (id: string) => deleteModifier(getUserDb(), characterId, id),
    onSuccess: done,
  });
  return { add, toggle, remove };
}
