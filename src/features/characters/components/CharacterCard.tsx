import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';
import { useTheme } from '@/theme/use-theme';

import type { CharacterCardData } from '../hooks/use-character-cards';

interface Props {
  data: CharacterCardData;
  onPress: () => void;
  onLongPress: () => void;
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    card: {
      padding: t.space.lg,
      gap: t.space.sm,
      borderRadius: t.radius.lg,
      borderWidth: t.scheme === 'dark' ? 1 : 0,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surfaceAlt,
      minHeight: t.minTouch * 1.5,
      ...t.elevation.card,
    },
    head: { flexDirection: 'row', alignItems: 'center', gap: t.space.md },
    avatar: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.colors.primary,
    },
    names: { flex: 1, gap: 2 },
    pressed: { opacity: 0.85 },
    top: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'baseline',
      gap: t.space.sm,
    },
    track: { height: 10, borderRadius: 5, backgroundColor: t.colors.border, overflow: 'hidden' },
    fill: { height: '100%', borderRadius: 5 },
  });

/** Fraction of maximum HP remaining, clamped to 0..1 (0 when the maximum is unknown). */
export const hpFraction = (current: number, max: number): number =>
  max <= 0 ? 0 : Math.min(1, Math.max(0, current / max));

export function CharacterCard({ data, onPress, onLongPress }: Props) {
  const t = useT();
  const styles = useStyles(makeStyles);
  const theme = useTheme();
  const fraction = hpFraction(data.hpCurrent, data.hpMax);
  const low = fraction <= 0.25;
  const hpText = t('characters.hpOfMax', { current: data.hpCurrent, max: data.hpMax });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${data.name}, ${data.subtitle}, ${hpText}`}
      accessibilityHint={t('characters.cardHint')}
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityActions={[{ name: 'menu', label: t('characters.moreActions') }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'menu') onLongPress();
      }}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.head}>
        <View
          style={styles.avatar}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Text variant="title" tone="onPrimary">
            {data.name.trim().charAt(0).toUpperCase()}
          </Text>
        </View>
        <View style={styles.names}>
          <Text variant="title" numberOfLines={1}>
            {data.name}
          </Text>
          {data.subtitle ? (
            <Text tone="muted" numberOfLines={1}>
              {data.subtitle}
            </Text>
          ) : null}
        </View>
      </View>
      <View style={styles.top}>
        <Text variant="label" tone="muted">
          {hpText}
          {data.hpTemp > 0 ? ` +${data.hpTemp}` : ''}
        </Text>
      </View>
      <View
        style={styles.track}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <View
          testID="hp-fill"
          style={[
            styles.fill,
            {
              width: `${Math.round(fraction * 100)}%`,
              backgroundColor: low ? theme.colors.hp : theme.colors.success,
            },
          ]}
        />
      </View>
    </Pressable>
  );
}
