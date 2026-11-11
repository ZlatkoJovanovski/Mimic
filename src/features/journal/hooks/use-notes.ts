import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getUserDb } from '@/db/user/client';
import {
  createNote,
  getNote,
  listNotes,
  listTags,
  searchNotes,
  softDeleteNote,
  updateNote,
  type NoteFilter,
  type NoteHit,
  type NewNote,
  type NotePatch,
} from '@/db/user/repos/notes';
import { buildFtsQuery } from '@/features/compendium/fts-query';

export const noteKeys = { all: ['notes'] as const };

export function useNotes(filter: NoteFilter = {}) {
  return useQuery({
    queryKey: [...noteKeys.all, 'list', filter],
    queryFn: () => listNotes(getUserDb(), filter),
  });
}

export function useTags(characterId?: string) {
  return useQuery({
    queryKey: [...noteKeys.all, 'tags', characterId ?? 'all'],
    queryFn: () => listTags(getUserDb(), { characterId }),
  });
}

export function useNote(id: string) {
  return useQuery({
    queryKey: [...noteKeys.all, 'detail', id],
    queryFn: () => getNote(getUserDb(), id) ?? null,
  });
}

export function useNoteSearch(query: string, characterId?: string) {
  return useQuery<NoteHit[]>({
    queryKey: [...noteKeys.all, 'search', query, characterId ?? 'all'],
    enabled: buildFtsQuery(query) !== null,
    placeholderData: keepPreviousData,
    queryFn: () => searchNotes(getUserDb(), query, { characterId }),
  });
}

export function useNoteActions() {
  const client = useQueryClient();
  const onSuccess = () => client.invalidateQueries({ queryKey: noteKeys.all });
  const create = useMutation({
    mutationFn: async (input: NewNote) => createNote(getUserDb(), input),
    onSuccess,
  });
  const update = useMutation({
    mutationFn: async (v: { id: string; patch: NotePatch }) =>
      updateNote(getUserDb(), v.id, v.patch),
    onSuccess,
  });
  const remove = useMutation({
    mutationFn: async (id: string) => softDeleteNote(getUserDb(), id),
    onSuccess,
  });
  return { create, update, remove };
}
