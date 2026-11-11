import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Markdown } from '@/components/ui/Markdown';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Text } from '@/components/ui/Text';
import { parseTags, type Note, type NotePatch } from '@/db/user/repos/notes';
import { LabeledInput } from '@/features/creation/components/LabeledInput';
import { useT } from '@/i18n';
import { isValidIsoDate, todayIso } from '@/lib/date';

import { useAutosave } from '../hooks/use-autosave';

interface Props {
  note: Note;
  onSave: (patch: NotePatch) => void;
  onDelete: () => void;
  error?: string | null;
}

type View_ = 'edit' | 'preview';

/** Title, Markdown body with preview, tags, session date and pin. Changes save after 500 ms. */
export function NoteEditor({ note, onSave, onDelete, error }: Props) {
  const t = useT();
  const [title, setTitle] = useState(note.title);
  const [body, setBody] = useState(note.body);
  const [tagsText, setTagsText] = useState(note.tags.join(', '));
  const [date, setDate] = useState(note.sessionDate ?? '');
  const [pinned, setPinned] = useState(note.pinned === 1);
  const [view, setView] = useState<View_>('edit');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const dateOk = date.trim() === '' || isValidIsoDate(date.trim());

  // An unfinished date is held back until it is valid, so typing never errors.
  useAutosave(
    {
      title,
      body,
      tags: parseTags(tagsText),
      ...(dateOk ? { sessionDate: date.trim() === '' ? null : date.trim() } : {}),
    },
    onSave,
  );

  return (
    <View style={{ gap: 12 }}>
      <LabeledInput
        testID="note-title"
        label={t('journal.title')}
        value={title}
        onChangeText={setTitle}
      />
      <SegmentedControl<View_>
        options={[
          { value: 'edit', label: t('journal.edit') },
          { value: 'preview', label: t('journal.preview') },
        ]}
        value={view}
        onChange={setView}
      />
      {view === 'edit' ? (
        <LabeledInput label={t('journal.body')} multiline value={body} onChangeText={setBody} />
      ) : body.trim() === '' ? (
        <Text tone="muted">{t('journal.emptyPreview')}</Text>
      ) : (
        <Markdown>{body}</Markdown>
      )}
      <LabeledInput
        label={t('journal.tags')}
        placeholder={t('journal.tagsPlaceholder')}
        value={tagsText}
        onChangeText={setTagsText}
        autoCapitalize="none"
      />
      <LabeledInput
        label={t('journal.date')}
        placeholder="2026-03-14"
        value={date}
        onChangeText={setDate}
        autoCapitalize="none"
      />
      {!dateOk ? (
        <Text variant="label" tone="danger" accessibilityLiveRegion="polite">
          {t('journal.dateInvalid')}
        </Text>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Button
          label={t('journal.today')}
          variant="secondary"
          onPress={() => setDate(todayIso())}
        />
        <Button
          label={pinned ? t('journal.unpin') : t('journal.pin')}
          variant="secondary"
          onPress={() => {
            setPinned(!pinned);
            onSave({ pinned: !pinned });
          }}
        />
      </View>
      {error ? <Text tone="danger">{error}</Text> : null}
      <Button
        label={confirmDelete ? t('journal.confirmDelete') : t('journal.delete')}
        variant={confirmDelete ? 'danger' : 'secondary'}
        onPress={() => (confirmDelete ? onDelete() : setConfirmDelete(true))}
      />
    </View>
  );
}
