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
      borderRadius: t.radius.md,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surfaceAlt,
      minHeight: t.minTouch * 1.5,
    },
    pressed: { opacity: 0.85 },
    top: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'baseline',
      gap: t.space.sm,
    },
    track: { height: 8, borderRadius: 4, backgroundColor: t.colors.border, overflow: 'hidden' },
    fill: { height: '100%', borderRadius: 4 },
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
      <View style={styles.top}>
        <Text variant="title" style={{ flexShrink: 1 }}>
          {data.name}
        </Text>
        <Text variant="label" tone="muted">
          {hpText}
          {data.hpTemp > 0 ? ` +${data.hpTemp}` : ''}
        </Text>
      </View>
      {data.subtitle ? <Text tone="muted">{data.subtitle}</Text> : null}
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
