import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { splitHighlights } from '@/features/compendium/fts-query';
import { useT } from '@/i18n';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

export interface NoteListItem {
  id: string;
  title: string;
  body: string;
  tags: string[];
  sessionDate: string | null;
  pinned: number;
}

interface Props {
  notes: NoteListItem[];
  /** Search excerpts by note id, with highlight markers. */
  snippets?: Record<string, string>;
  onOpen: (id: string) => void;
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    row: {
      gap: 2,
      minHeight: t.minTouch,
      padding: t.space.md,
      borderRadius: t.radius.lg,
      borderWidth: t.scheme === 'dark' ? 1 : 0,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surfaceAlt,
      ...t.elevation.card,
    },
    pressed: { backgroundColor: t.colors.surfaceAlt },
    hit: { fontWeight: '700' },
  });

const preview = (body: string) => body.replace(/\s+/g, ' ').trim().slice(0, 100);

export function NoteList({ notes, snippets = {}, onOpen }: Props) {
  const t = useT();
  const styles = useStyles(makeStyles);
  return (
    <View style={{ gap: 8 }}>
      {notes.map((n) => {
        const title = n.title.trim() || t('journal.untitled');
        const snippet = snippets[n.id];
        return (
          <Pressable
            key={n.id}
            accessibilityRole="button"
            accessibilityLabel={[
              n.pinned ? t('journal.pinned') : null,
              title,
              n.sessionDate,
              n.tags.length > 0 ? n.tags.join(', ') : null,
            ]
              .filter(Boolean)
              .join('. ')}
            onPress={() => onOpen(n.id)}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <Text>{title}</Text>
            <Text variant="label" tone="muted">
              {[
                n.pinned ? t('journal.pinned') : null,
                n.sessionDate,
                n.tags.map((x) => `#${x}`).join(' '),
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            <Text variant="label" tone="muted" numberOfLines={2}>
              {snippet
                ? splitHighlights(snippet).map((p, i) => (
                    <Text key={i} variant="label" style={p.hit ? styles.hit : undefined}>
                      {p.text}
                    </Text>
                  ))
                : preview(n.body)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
