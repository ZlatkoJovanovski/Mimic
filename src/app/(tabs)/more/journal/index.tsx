import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Screen } from '@/components/ui/Screen';
import { buildFtsQuery } from '@/features/compendium/fts-query';
import { LabeledInput } from '@/features/creation/components/LabeledInput';
import { NoteList } from '@/features/journal/components/NoteList';
import { TagFilter } from '@/features/journal/components/TagFilter';
import {
  useNoteActions,
  useNoteSearch,
  useNotes,
  useTags,
} from '@/features/journal/hooks/use-notes';
import { useT } from '@/i18n';
import { useDebouncedValue } from '@/lib/use-debounced-value';

export default function Journal() {
  const t = useT();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState<string | null>(null);
  const debounced = useDebouncedValue(query, 250);
  const searching = buildFtsQuery(debounced) !== null;

  const notes = useNotes({ tag: tag ?? undefined });
  const tags = useTags();
  const hits = useNoteSearch(debounced);
  const { create } = useNoteActions();

  const open = (id: string) => router.push(`/more/journal/${id}` as Href);

  // Search results keep the search order; the tag filter still applies.
  const all = notes.data ?? [];
  const shown = searching
    ? (hits.data ?? []).flatMap((h) => all.filter((n) => n.id === h.id))
    : all;
  const snippets = Object.fromEntries((hits.data ?? []).map((h) => [h.id, h.snippet]));

  return (
    <Screen>
      <Button
        label={t('journal.new')}
        disabled={create.isPending}
        onPress={() => create.mutate({}, { onSuccess: open })}
      />
      <LabeledInput label={t('journal.search')} value={query} onChangeText={setQuery} />
      <TagFilter tags={tags.data ?? []} active={tag} onChange={setTag} />
      {shown.length === 0 ? (
        <EmptyState
          icon={
            searching
              ? { ios: 'magnifyingglass', android: 'search_off' }
              : { ios: 'note.text', android: 'edit_note' }
          }
          title={searching ? t('journal.noResults') : t('journal.emptyTitle')}
          message={searching ? '' : t('journal.emptyMessage')}
        />
      ) : (
        <NoteList notes={shown} snippets={searching ? snippets : undefined} onOpen={open} />
      )}
    </Screen>
  );
}
