import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import type { SearchHit } from '@/db/srd/search';
import { useT } from '@/i18n';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

import { splitHighlights } from '../fts-query';
import { KINDS } from '../kinds';

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    row: {
      paddingVertical: t.space.md,
      paddingHorizontal: t.space.lg,
      gap: 2,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: t.colors.border,
      minHeight: t.minTouch,
    },
    pressed: { backgroundColor: t.colors.surfaceAlt },
    meta: { flexDirection: 'row', gap: t.space.sm, alignItems: 'center' },
    hit: { color: t.colors.primary, fontWeight: '700' },
  });

/** Display text of a search-hit kind, e.g. "spell" -> "Spell". */
function useKindLabel() {
  const t = useT();
  return (searchKind: string) => {
    const k = KINDS.find((x) => x.searchKind === searchKind);
    return k ? t(`compendium.kindsSingular.${k.kind}`) : searchKind;
  };
}

interface Props {
  hit: SearchHit;
  onPress: () => void;
}

export function ResultRow({ hit, onPress }: Props) {
  const styles = useStyles(makeStyles);
  const t = useT();
  const kindLabel = useKindLabel();
  const parts = splitHighlights(hit.snippet);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${hit.name}, ${kindLabel(hit.kind)}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.meta}>
        <Text style={{ flexShrink: 1 }}>{hit.name}</Text>
        <Text variant="label" tone="muted">
          {kindLabel(hit.kind)}
          {hit.source === 'hb' ? ` · ${t('homebrew.badge')}` : ''}
        </Text>
      </View>
      {hit.detail ? (
        <Text variant="label" tone="primary" numberOfLines={2}>
          {hit.detail}
        </Text>
      ) : parts.length > 0 ? (
        <Text variant="label" tone="muted" numberOfLines={2}>
          {parts.map((p, i) => (
            <RNText key={i} style={p.hit ? styles.hit : undefined}>
              {p.text}
            </RNText>
          ))}
        </Text>
      ) : null}
    </Pressable>
  );
}
