import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { haptic } from '@/lib/haptics';
import type { SlotChoice, SlotState } from '@/rules/spells/casting';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: t.space.md },
    label: { width: 64 },
    pips: { flexDirection: 'row', flexWrap: 'wrap', flex: 1 },
    hit: {
      minWidth: t.minTouch,
      minHeight: t.minTouch,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pip: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: t.colors.primary },
    full: { backgroundColor: t.colors.primary },
  });

interface Props {
  state: SlotState;
  /** Called with the slot and the new number of used slots. */
  onChange: (slot: SlotChoice, used: number) => void;
}

function Pips({
  label,
  total,
  used,
  onChange,
}: {
  label: string;
  total: number;
  used: number;
  onChange: (used: number) => void;
}) {
  const styles = useStyles(makeStyles);
  const t = useT();
  const left = total - used;
  return (
    <View style={styles.row}>
      <Text variant="label" style={styles.label}>
        {label}
      </Text>
      <View style={styles.pips}>
        {Array.from({ length: total }, (_, i) => {
          const available = i < left;
          return (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityLabel={t(available ? 'spells.slotAvailable' : 'spells.slotUsed', {
                label,
                n: i + 1,
                total,
              })}
              onPress={() => {
                haptic.select();
                onChange(available ? used + 1 : used - 1);
              }}
              style={styles.hit}
            >
              <View style={[styles.pip, available && styles.full]} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Tap a filled pip to use a slot, an empty pip to get it back. */
export function SlotTracker({ state, onChange }: Props) {
  const t = useT();
  return (
    <View>
      {state.total.map((total, i) =>
        total > 0 ? (
          <Pips
            key={i}
            label={t('spells.levelN', { level: i + 1 })}
            total={total}
            used={Math.min(total, state.used[i] ?? 0)}
            onChange={(used) => onChange({ kind: 'standard', level: i + 1 }, used)}
          />
        ) : null,
      )}
      {state.pact ? (
        <Pips
          label={t('spells.pact', { level: state.pact.level })}
          total={state.pact.count}
          used={Math.min(state.pact.count, state.pact.used)}
          onChange={(used) => onChange({ kind: 'pact', level: state.pact!.level }, used)}
        />
      ) : null}
    </View>
  );
}
