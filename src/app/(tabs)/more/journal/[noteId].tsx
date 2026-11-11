import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { EmptyState } from '@/components/ui/EmptyState';
import { Screen } from '@/components/ui/Screen';
import { ScreenSkeleton } from '@/components/ui/Skeleton';
import { NoteEditor } from '@/features/journal/components/NoteEditor';
import { useNote, useNoteActions } from '@/features/journal/hooks/use-notes';
import { useT } from '@/i18n';

export default function NoteScreen() {
  const t = useT();
  const router = useRouter();
  const { noteId } = useLocalSearchParams<{ noteId: string }>();
  const { data, isPending } = useNote(noteId);
  const { update, remove } = useNoteActions();

  if (isPending) return <ScreenSkeleton />;
  if (!data) {
    return (
      <Screen>
        <EmptyState title={t('journal.notFound')} message="" />
      </Screen>
    );
  }
  return (
    <>
      <Stack.Screen options={{ title: data.title.trim() || t('journal.untitled') }} />
      <Screen>
        <NoteEditor
          note={data}
          error={update.error?.message ?? null}
          onSave={(patch) => update.mutate({ id: data.id, patch })}
          onDelete={() => remove.mutate(data.id, { onSuccess: () => router.back() })}
        />
      </Screen>
    </>
  );
}
