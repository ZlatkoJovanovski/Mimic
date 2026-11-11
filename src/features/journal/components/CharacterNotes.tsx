import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { buildFtsQuery } from '@/features/compendium/fts-query';
import { LabeledInput } from '@/features/creation/components/LabeledInput';
import { useT } from '@/i18n';
import { useDebouncedValue } from '@/lib/use-debounced-value';

import { useNoteActions, useNoteSearch, useNotes, useTags } from '../hooks/use-notes';
import { NoteList } from './NoteList';
import { TagFilter } from './TagFilter';

/** The Notes tab of a character sheet: only this character's notes. */
export function CharacterNotes({ characterId }: { characterId: string }) {
  const t = useT();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState<string | null>(null);
  const debounced = useDebouncedValue(query, 250);
  const searching = buildFtsQuery(debounced) !== null;

  const notes = useNotes({ characterId, tag: tag ?? undefined });
  const tags = useTags(characterId);
  const hits = useNoteSearch(debounced, characterId);
  const { create } = useNoteActions();

  const open = (id: string) => router.push(`/more/journal/${id}` as Href);
  const all = notes.data ?? [];
  const shown = searching
    ? (hits.data ?? []).flatMap((h) => all.filter((n) => n.id === h.id))
    : all;
  const snippets = Object.fromEntries((hits.data ?? []).map((h) => [h.id, h.snippet]));

  return (
    <View style={{ gap: 12 }}>
      <Button
        label={t('journal.new')}
        disabled={create.isPending}
        onPress={() => create.mutate({ characterId }, { onSuccess: open })}
      />
      <LabeledInput label={t('journal.search')} value={query} onChangeText={setQuery} />
      <TagFilter tags={tags.data ?? []} active={tag} onChange={setTag} />
      {shown.length === 0 ? (
        <Text tone="muted">{searching ? t('journal.noResults') : t('journal.emptyCharacter')}</Text>
      ) : (
        <NoteList notes={shown} snippets={searching ? snippets : undefined} onOpen={open} />
      )}
    </View>
  );
}
