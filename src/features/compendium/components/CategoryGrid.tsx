import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';
import { useTheme } from '@/theme/use-theme';

import { KINDS, type CompendiumKind } from '../kinds';

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.md },
    tile: {
      width: '47.5%',
      minHeight: 84,
      padding: t.space.lg,
      gap: t.space.sm,
      borderRadius: t.radius.lg,
      borderWidth: t.scheme === 'dark' ? 1 : 0,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surfaceAlt,
      ...t.elevation.card,
      justifyContent: 'space-between',
    },
    pressed: { opacity: 0.8 },
  });

export function CategoryGrid({ onSelect }: { onSelect: (kind: CompendiumKind) => void }) {
  const t = useT();
  const theme = useTheme();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.grid}>
      {KINDS.map((k) => (
        <Pressable
          key={k.kind}
          accessibilityRole="button"
          accessibilityLabel={t(`compendium.kinds.${k.kind}`)}
          onPress={() => onSelect(k.kind)}
          style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
        >
          <SymbolView
            name={{ ios: k.icon.ios as never, android: k.icon.android as never }}
            size={26}
            tintColor={theme.colors.primary}
          />
          <Text variant="label">{t(`compendium.kinds.${k.kind}`)}</Text>
        </Pressable>
      ))}
    </View>
  );
}
