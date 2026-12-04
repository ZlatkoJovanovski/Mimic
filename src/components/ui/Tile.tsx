import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';
import { useTheme } from '@/theme/use-theme';

import { Text } from './Text';

export interface TileIcon {
  ios: string;
  android: string;
}

interface Props {
  title: string;
  subtitle?: string;
  icon: TileIcon;
  onPress: () => void;
  accessibilityLabel?: string;
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    tile: {
      flex: 1,
      minHeight: 112,
      padding: t.space.lg,
      gap: t.space.md,
      borderRadius: t.radius.lg,
      borderWidth: t.scheme === 'dark' ? 1 : 0,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surfaceAlt,
      ...t.elevation.card,
    },
    badge: {
      width: 44,
      height: 44,
      borderRadius: t.radius.md,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.colors.surface,
    },
    pressed: { opacity: 0.8 },
    text: { gap: 2 },
  });

/** A raised, tappable card with an icon: used for the More menu and the compendium categories. */
export function Tile({ title, subtitle, icon, onPress, accessibilityLabel }: Props) {
  const styles = useStyles(makeStyles);
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (subtitle ? `${title}, ${subtitle}` : title)}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
    >
      <View style={styles.badge}>
        <SymbolView
          name={{ ios: icon.ios as never, android: icon.android as never }}
          size={24}
          tintColor={theme.colors.primary}
        />
      </View>
      <View style={styles.text}>
        <Text>{title}</Text>
        {subtitle ? (
          <Text variant="label" tone="muted">
            {subtitle}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}
