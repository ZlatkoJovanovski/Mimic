import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import type { Combatant } from '@/db/user/repos/encounters';
import { useT } from '@/i18n';
import { refLabel } from '@/lib/ref-label';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

interface Props {
  combatant: Combatant;
  current: boolean;
  onPress: () => void;
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.md,
      minHeight: t.minTouch + t.space.lg,
      padding: t.space.md,
      borderRadius: t.radius.lg,
      borderWidth: t.scheme === 'dark' ? 1 : 0,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surfaceAlt,
      ...t.elevation.card,
    },
    current: {
      borderColor: t.colors.primary,
      borderWidth: 3,
    },
    down: { opacity: 0.6 },
    init: { width: 40, alignItems: 'center' },
    body: { flex: 1, gap: 2 },
  });

/** One line of the initiative list. Tap it for hit points, initiative and conditions. */
export function CombatantRow({ combatant: c, current, onPress }: Props) {
  const t = useT();
  const styles = useStyles(makeStyles);
  const conditions = c.conditions.map(refLabel);
  const down = c.hpCurrent <= 0;
  const hp = t('encounter.hp', { current: c.hpCurrent, max: c.hpMax });
  const init = c.initiative === null ? '–' : String(c.initiative);

  const label = [
    c.name,
    t('encounter.initiativeLabel', { value: c.initiative === null ? t('encounter.none') : init }),
    hp,
    t('encounter.ac', { ac: c.ac }),
    c.hpTemp > 0 ? t('encounter.temp', { temp: c.hpTemp }) : null,
    conditions.length > 0 ? conditions.join(', ') : null,
    down ? t('encounter.down') : null,
    current ? t('encounter.currentTurn') : null,
  ]
    .filter(Boolean)
    .join('. ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: current }}
      onPress={onPress}
      style={[styles.row, current && styles.current, down && styles.down]}
    >
      <View style={styles.init}>
        <Text variant="title">{init}</Text>
      </View>
      <View style={styles.body}>
        <Text>{c.name}</Text>
        <Text variant="label" tone="muted">
          {hp}
          {c.hpTemp > 0 ? ` +${c.hpTemp}` : ''} · {t('encounter.ac', { ac: c.ac })}
        </Text>
        {conditions.length > 0 ? (
          <Text variant="label" tone="danger">
            {conditions.join(', ')}
          </Text>
        ) : null}
      </View>
      {current ? (
        <Text variant="label" tone="primary" accessibilityElementsHidden>
          ▶
        </Text>
      ) : null}
    </Pressable>
  );
}
