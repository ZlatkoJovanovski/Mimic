import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getUserDb } from '@/db/user/client';
import {
  createHomebrew,
  getHomebrew,
  listHomebrew,
  softDeleteHomebrew,
  updateHomebrew,
  type HomebrewEntry,
  type HomebrewFilter,
} from '@/db/user/repos/homebrew';
import { characterKeys } from '@/features/characters/keys';
import type { HomebrewInput } from '@/domain/homebrew';

export const homebrewKeys = { all: ['homebrew'] as const };

export function useHomebrewList(filter: HomebrewFilter = {}) {
  return useQuery<HomebrewEntry[]>({
    queryKey: [...homebrewKeys.all, 'list', filter],
    queryFn: () => listHomebrew(getUserDb(), filter),
  });
}

export function useHomebrew(id: string | undefined) {
  return useQuery<HomebrewEntry | null>({
    queryKey: [...homebrewKeys.all, 'detail', id],
    enabled: !!id,
    queryFn: () => (id ? (getHomebrew(getUserDb(), id) ?? null) : null),
  });
}

/**
 * Saving or deleting homebrew can change character sheets (an item's modifiers), search results
 * and the compendium, so those are refreshed too.
 */
export function useHomebrewActions() {
  const client = useQueryClient();
  const onSuccess = () => {
    void client.invalidateQueries({ queryKey: homebrewKeys.all });
    void client.invalidateQueries({ queryKey: characterKeys.all });
    void client.invalidateQueries({ queryKey: ['search'] });
    void client.invalidateQueries({ queryKey: ['item-search'] });
  };
  const create = useMutation({
    mutationFn: async (input: HomebrewInput) => createHomebrew(getUserDb(), input),
    onSuccess,
  });
  const update = useMutation({
    mutationFn: async (v: { id: string; name: string; data: Record<string, unknown> }) =>
      updateHomebrew(getUserDb(), v.id, { name: v.name, data: v.data }),
    onSuccess,
  });
  const remove = useMutation({
    mutationFn: async (id: string) => softDeleteHomebrew(getUserDb(), id),
    onSuccess,
  });
  return { create, update, remove };
}
