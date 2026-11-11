import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Screen } from '@/components/ui/Screen';
import { ScreenSkeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { characterPatchSchema } from '@/domain/character';
import { useUpdateCharacter } from '@/features/characters/hooks/use-characters';
import { LabeledInput } from '@/features/creation/components/LabeledInput';
import { useCharacterSheet } from '@/features/sheet/hooks/use-character-sheet';
import { useT } from '@/i18n';

const editSchema = characterPatchSchema.pick({
  name: true,
  alignment: true,
  xp: true,
  appearanceNotes: true,
});

interface Initial {
  name: string;
  alignment: string | null;
  xp: number;
  appearanceNotes: string;
}

/** The form starts from the saved values; it is only rendered once the character has loaded. */
function EditForm({ id, initial }: { id: string; initial: Initial }) {
  const t = useT();
  const router = useRouter();
  const update = useUpdateCharacter(id);

  const [name, setName] = useState(initial.name);
  const [alignment, setAlignment] = useState(initial.alignment ?? '');
  const [xp, setXp] = useState(String(initial.xp));
  const [notes, setNotes] = useState(initial.appearanceNotes);

  const parsed = editSchema.safeParse({
    name,
    alignment: alignment.trim() === '' ? null : alignment.trim(),
    xp: Number(xp || 0),
    appearanceNotes: notes,
  });
  const error = parsed.success ? null : (parsed.error.issues[0]?.message ?? null);
  const save = () =>
    parsed.success && update.mutate(parsed.data, { onSuccess: () => router.back() });

  return (
    <Screen>
      <LabeledInput label={t('creation.nameLabel')} value={name} onChangeText={setName} />
      <LabeledInput
        label={t('edit.alignment')}
        placeholder={t('edit.alignmentPlaceholder')}
        value={alignment}
        onChangeText={setAlignment}
      />
      <LabeledInput
        label={t('edit.xp')}
        value={xp}
        onChangeText={(v) => setXp(v.replace(/[^0-9]/g, ''))}
      />
      <LabeledInput label={t('edit.notes')} multiline value={notes} onChangeText={setNotes} />
      {error ? (
        <Text variant="label" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <Button
        label={t('edit.save')}
        disabled={!parsed.success || update.isPending}
        onPress={save}
      />
    </Screen>
  );
}

export default function EditCharacter() {
  const t = useT();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, isPending } = useCharacterSheet(id);

  if (isPending) return <ScreenSkeleton />;
  if (!data) {
    return (
      <Screen>
        <EmptyState title={t('sheet.notFound')} message={t('sheet.notFoundMessage')} />
      </Screen>
    );
  }
  const c = data.aggregate.character;
  return (
    <>
      <Stack.Screen options={{ title: t('edit.title') }} />
      <EditForm
        id={id}
        initial={{
          name: c.name,
          alignment: c.alignment,
          xp: c.xp,
          appearanceNotes: c.appearanceNotes,
        }}
      />
    </>
  );
}
