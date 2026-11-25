import { SectionHeader } from '@/components/ui/SectionHeader';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Text } from '@/components/ui/Text';
import { LabeledInput } from '@/features/creation/components/LabeledInput';
import { HistoryList } from '@/features/dice/components/HistoryList';
import { RollResult } from '@/features/dice/components/RollResult';
import { useClearRolls, useRoll, useRollHistory } from '@/features/dice/hooks/use-roll';
import { useShake } from '@/features/dice/hooks/use-shake';
import { useT } from '@/i18n';
import { useScreenFocused } from '@/lib/use-focused';
import { useSettings } from '@/stores/settings';
import { ParseError } from '@/rules/dice/types';
import { useDiceTray, type RollMode } from '@/stores/dice-tray';

const QUICK_DICE = [4, 6, 8, 10, 12, 20, 100] as const;

export default function DiceScreen() {
  const t = useT();
  const roll = useRoll();
  const history = useRollHistory();
  const clear = useClearRolls();
  const { mode, setMode, expression, setExpression, last } = useDiceTray();
  const [error, setError] = useState<string | null>(null);

  const run = (expr: string, withMode: boolean) => {
    setError(null);
    roll.mutate(
      { expression: expr, mode: withMode ? mode : 'normal' },
      { onError: (e) => setError(e instanceof ParseError ? e.message : t('dice.failed')) },
    );
  };

  // Shaking the phone rolls what is typed (or a d20 when nothing is) while this tab is shown.
  const focused = useScreenFocused();
  const shakeToRoll = useSettings((s) => s.shakeToRoll);
  useShake(() => run(expression.trim() === '' ? '1d20' : expression, true), focused && shakeToRoll);

  return (
    <Screen>
      <SegmentedControl<RollMode>
        options={[
          { value: 'normal', label: t('dice.normal') },
          { value: 'adv', label: t('dice.advantage') },
          { value: 'dis', label: t('dice.disadvantage') },
        ]}
        value={mode}
        onChange={setMode}
      />
      <Text variant="label" tone="muted">
        {t('dice.modeHint')}
      </Text>
      {shakeToRoll ? (
        <Text variant="label" tone="muted">
          {t('dice.shakeHint')}
        </Text>
      ) : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {QUICK_DICE.map((n) => (
          <View key={n} style={{ minWidth: 72 }}>
            <Button
              label={n === 100 ? 'd%' : `d${n}`}
              accessibilityLabel={t('dice.rollDie', { sides: n })}
              variant={n === 20 ? 'primary' : 'secondary'}
              onPress={() => run(`1d${n}`, n === 20)}
            />
          </View>
        ))}
      </View>

      <LabeledInput
        testID="dice-expression"
        label={t('dice.expression')}
        placeholder="2d6+3"
        value={expression}
        onChangeText={setExpression}
        autoCapitalize="none"
        autoCorrect={false}
      />
      {error ? (
        <Text variant="label" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <Button
        testID="dice-roll"
        label={t('dice.roll')}
        disabled={expression.trim() === ''}
        onPress={() => run(expression, true)}
      />

      {last ? <RollResult result={last.result} label={last.label} /> : null}

      <SectionHeader>{t('dice.history')}</SectionHeader>
      <HistoryList rolls={history.data ?? []} />
      {(history.data?.length ?? 0) > 0 ? (
        <Button label={t('dice.clear')} variant="secondary" onPress={() => clear.mutate()} />
      ) : null}
    </Screen>
  );
}
