import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Stepper } from '@/components/ui/Stepper';
import { Text } from '@/components/ui/Text';
import { hpFraction } from '@/features/characters/components/CharacterCard';
import { useT } from '@/i18n';
import {
  applyDamage,
  applyHealing,
  hpStatus,
  setDeathSaves,
  setTempHp,
  type HpState,
} from '@/rules/death-saves';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';
import { useTheme } from '@/theme/use-theme';

interface Props {
  state: HpState;
  onChange: (next: HpState) => void;
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    top: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
    big: { flexDirection: 'row', alignItems: 'baseline', gap: t.space.sm },
    input: {
      minHeight: t.minTouch,
      minWidth: 88,
      textAlign: 'center',
      borderWidth: 1,
      borderColor: t.colors.border,
      borderRadius: t.radius.pill,
      color: t.colors.text,
      backgroundColor: t.colors.surface,
      ...t.type.title,
    },
    buttons: { flexDirection: 'row', gap: t.space.sm, flexWrap: 'wrap', alignItems: 'center' },
    grow: { flex: 1 },
    track: { height: 12, borderRadius: 6, backgroundColor: t.colors.border, overflow: 'hidden' },
    fill: { height: '100%', borderRadius: 6 },
    deaths: { gap: t.space.sm },
  });

/**
 * Hit points: damage, healing and temporary HP, with death saves when the character is at 0.
 * All the arithmetic is in src/rules/death-saves.ts; this component only collects the amount.
 */
export function HpCard({ state, onChange }: Props) {
  const t = useT();
  const theme = useTheme();
  const styles = useStyles(makeStyles);
  const [amount, setAmount] = useState('1');
  const status = hpStatus(state);
  const value = Math.max(0, Math.floor(Number(amount) || 0));

  return (
    <Card>
      <View style={styles.top}>
        <View
          style={styles.big}
          accessible
          accessibilityLabel={t('sheet.hpOfMax', { current: state.current, max: state.max })}
        >
          <Text
            variant="display"
            style={{ color: status === 'ok' ? theme.colors.hp : theme.colors.danger }}
          >
            {state.current}
          </Text>
          <Text tone="muted">/ {state.max}</Text>
          {state.temp > 0 ? (
            <Text tone="muted">{t('combat.tempShort', { temp: state.temp })}</Text>
          ) : null}
        </View>
        {status !== 'ok' ? (
          <Text variant="label" tone="danger" accessibilityLiveRegion="polite">
            {t(`combat.status.${status}`)}
          </Text>
        ) : null}
      </View>

      <View
        style={styles.track}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <View
          style={[
            styles.fill,
            {
              width: `${Math.round(hpFraction(state.current, state.max) * 100)}%`,
              backgroundColor: status === 'ok' ? theme.colors.hp : theme.colors.danger,
            },
          ]}
        />
      </View>

      <View style={styles.buttons}>
        <TextInput
          testID="hp-amount"
          accessibilityLabel={t('combat.amount')}
          keyboardType="number-pad"
          value={amount}
          onChangeText={(v) => setAmount(v.replace(/[^0-9]/g, ''))}
          selectTextOnFocus
          style={styles.input}
        />
        <View style={styles.grow}>
          <Button
            testID="hp-damage"
            label={t('combat.damage')}
            variant="danger"
            disabled={value === 0}
            onPress={() => onChange(applyDamage(state, value))}
          />
        </View>
        <View style={styles.grow}>
          <Button
            testID="hp-heal"
            label={t('combat.heal')}
            disabled={value === 0}
            onPress={() => onChange(applyHealing(state, value))}
          />
        </View>
      </View>
      <Button
        label={t('combat.tempHp')}
        variant="secondary"
        disabled={value === 0}
        onPress={() => onChange(setTempHp(state, value))}
      />

      {status === 'dying' || status === 'stable' ? (
        <View style={styles.deaths}>
          <Text variant="label" tone="muted">
            {t('combat.deathSaves')}
          </Text>
          <Stepper
            label={t('combat.successes')}
            value={state.deathSuccess}
            min={0}
            max={3}
            onChange={(v) => onChange(setDeathSaves(state, v, state.deathFail))}
          />
          <Stepper
            label={t('combat.failures')}
            value={state.deathFail}
            min={0}
            max={3}
            onChange={(v) => onChange(setDeathSaves(state, state.deathSuccess, v))}
          />
        </View>
      ) : null}
    </Card>
  );
}
