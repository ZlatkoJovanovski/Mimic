import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { PALETTE_IDS, palettes, type PaletteId, type Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';
import { useTheme } from '@/theme/use-theme';

interface Props {
  value: PaletteId;
  onChange: (value: PaletteId) => void;
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { gap: t.space.sm },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.md },
    item: {
      minWidth: 72,
      minHeight: t.minTouch + 24,
      alignItems: 'center',
      justifyContent: 'center',
      gap: t.space.xs,
      padding: t.space.sm,
      borderRadius: t.radius.lg,
      borderWidth: 2,
      borderColor: 'transparent',
    },
    selected: { borderColor: t.colors.primary },
    swatch: {
      width: 36,
      height: 36,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: t.colors.border,
      overflow: 'hidden',
      flexDirection: 'row',
    },
    half: { flex: 1 },
  });

/** A row of colour scheme choices, each shown as a two-tone swatch (accent and background). */
export function PaletteSwatches({ value, onChange }: Props) {
  const t = useT();
  const styles = useStyles(makeStyles);
  const theme = useTheme();
  return (
    <View style={styles.wrap}>
      <Text variant="label" tone="muted">
        {t('settings.palette.title')}
      </Text>
      <View style={styles.row} accessibilityRole="radiogroup">
        {PALETTE_IDS.map((id) => {
          const c = palettes[id][theme.scheme];
          const name = t(`settings.palette.${id}`);
          const selected = id === value;
          return (
            <Pressable
              key={id}
              testID={`palette-${id}`}
              accessibilityRole="radio"
              accessibilityLabel={name}
              accessibilityState={{ selected }}
              onPress={() => onChange(id)}
              style={[styles.item, selected && styles.selected]}
            >
              <View style={styles.swatch}>
                <View style={[styles.half, { backgroundColor: c.primary }]} />
                <View style={[styles.half, { backgroundColor: c.surfaceAlt }]} />
              </View>
              <Text variant="label">{name}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
