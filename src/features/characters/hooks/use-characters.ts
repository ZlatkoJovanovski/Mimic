import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getUserDb } from '@/db/user/client';
import {
  createCharacter,
  duplicateCharacter,
  getAggregate,
  listCharacters,
  restoreCharacter,
  softDeleteCharacter,
  updateCharacter,
} from '@/db/user/repos/characters';
import type { CharacterPatch, NewCharacter } from '@/domain/character';

import { characterKeys } from '../keys';

export function useCharacters(filter: { campaignId?: string } = {}) {
  return useQuery({
    queryKey: characterKeys.list(filter),
    queryFn: () => listCharacters(getUserDb(), filter),
  });
}

export function useCharacter(id: string) {
  return useQuery({
    queryKey: characterKeys.detail(id),
    queryFn: () => getAggregate(getUserDb(), id) ?? null,
  });
}

/** Invalidate every character query after a write (lists and details share the root key). */
function useInvalidateCharacters() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: characterKeys.all });
}

export function useCreateCharacter() {
  const invalidate = useInvalidateCharacters();
  return useMutation({
    mutationFn: async (input: NewCharacter) => createCharacter(getUserDb(), input),
    onSuccess: invalidate,
  });
}

export function useUpdateCharacter(id: string) {
  const invalidate = useInvalidateCharacters();
  return useMutation({
    mutationFn: async (patch: CharacterPatch) => updateCharacter(getUserDb(), id, patch),
    onSuccess: invalidate,
  });
}

export function useDuplicateCharacter() {
  const invalidate = useInvalidateCharacters();
  return useMutation({
    mutationFn: async (id: string) => duplicateCharacter(getUserDb(), id),
    onSuccess: invalidate,
  });
}

export function useRestoreCharacter() {
  const invalidate = useInvalidateCharacters();
  return useMutation({
    mutationFn: async (id: string) => restoreCharacter(getUserDb(), id),
    onSuccess: invalidate,
  });
}

export function useDeleteCharacter() {
  const invalidate = useInvalidateCharacters();
  return useMutation({
    mutationFn: async (id: string) => softDeleteCharacter(getUserDb(), id),
    onSuccess: invalidate,
  });
}
