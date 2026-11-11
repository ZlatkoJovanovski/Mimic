import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Screen } from '@/components/ui/Screen';
import { ScreenSkeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { cryptoRng } from '@/features/dice/crypto-rng';
import { describeChange } from '@/features/rest/describe';
import { useRestActions, useRestData } from '@/features/rest/hooks/use-rest';
import { useCharacterSheet } from '@/features/sheet/hooks/use-character-sheet';
import { useT } from '@/i18n';
import { haptic } from '@/lib/haptics';
import { rollDice } from '@/rules/dice/roll';
import { averageRoll, hitDiceLeft, planLongRest, planShortRest, type SpentDie } from '@/rules/rest';

export default function Rest() {
  const t = useT();
  const router = useRouter();
  const { id, kind: kindParam } = useLocalSearchParams<{ id: string; kind?: string }>();
  const kind = kindParam === 'long' ? 'long' : 'short';
  const { data, isPending } = useCharacterSheet(id);
  const rest = useRestData(data);
  const actions = useRestActions(id);
  const [spent, setSpent] = useState<SpentDie[]>([]);

  if (isPending) return <ScreenSkeleton />;
  if (!data || !rest) {
    return (
      <Screen>
        <EmptyState title={t('sheet.notFound')} message={t('sheet.notFoundMessage')} />
      </Screen>
    );
  }

  const plan =
    kind === 'short' ? planShortRest(rest.state, spent, rest.conMod) : planLongRest(rest.state);
  const spentOf = (classIndex: string) => spent.filter((s) => s.classIndex === classIndex).length;
  const modText = rest.conMod >= 0 ? `+${rest.conMod}` : `${rest.conMod}`;

  const finish = () =>
    actions.rest.mutate(
      { kind, plan, defs: rest.defs },
      {
        onSuccess: () => {
          haptic.success();
          router.back();
        },
      },
    );

  return (
    <>
      <Stack.Screen
        options={{ title: t(kind === 'short' ? 'rest.shortTitle' : 'rest.longTitle') }}
      />
      <Screen>
        <Text>{t(kind === 'short' ? 'rest.shortIntro' : 'rest.longIntro')}</Text>

        {kind === 'short' ? (
          <View style={{ gap: 8 }}>
            <Text variant="title" accessibilityRole="header">
              {t('rest.hitDice')}
            </Text>
            <Text variant="label" tone="muted">
              {t('rest.hitDiceHint', { mod: modText })}
            </Text>
            {rest.state.hitDice.map((p) => {
              const left = hitDiceLeft(p) - spentOf(p.classIndex);
              const name = rest.classNames[p.classIndex] ?? p.classIndex;
              return (
                <Card key={p.classIndex}>
                  <Text>{t('rest.poolLabel', { name, die: p.die, left, total: p.total })}</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    <Button
                      label={t('rest.roll', { die: p.die })}
                      accessibilityLabel={t('rest.rollFor', { die: p.die, name })}
                      disabled={left <= 0}
                      onPress={() =>
                        setSpent([
                          ...spent,
                          {
                            classIndex: p.classIndex,
                            roll: rollDice(`1d${p.die}`, cryptoRng).total,
                          },
                        ])
                      }
                    />
                    <Button
                      label={t('rest.average', { value: averageRoll(p.die) })}
                      accessibilityLabel={t('rest.averageFor', { die: p.die, name })}
                      variant="secondary"
                      disabled={left <= 0}
                      onPress={() =>
                        setSpent([...spent, { classIndex: p.classIndex, roll: averageRoll(p.die) }])
                      }
                    />
                  </View>
                </Card>
              );
            })}
            {spent.length > 0 ? (
              <View accessibilityLiveRegion="polite" style={{ gap: 4 }}>
                {spent.map((s, i) => (
                  <Text key={i} variant="label">
                    {t('rest.spentLine', {
                      roll: s.roll,
                      mod: modText,
                      count: Math.max(0, s.roll + rest.conMod),
                    })}
                  </Text>
                ))}
                <Button
                  label={t('rest.undo')}
                  variant="secondary"
                  onPress={() => setSpent(spent.slice(0, -1))}
                />
              </View>
            ) : null}
          </View>
        ) : null}

        <Text variant="title" accessibilityRole="header">
          {t('rest.summary')}
        </Text>
        {plan.changes.length === 0 ? (
          <Text tone="muted">{t('rest.nothing')}</Text>
        ) : (
          <View accessibilityLiveRegion="polite" style={{ gap: 4 }}>
            {plan.changes.map((c, i) => (
              <Text key={i}>• {describeChange(c, t)}</Text>
            ))}
          </View>
        )}
        {actions.rest.error ? <Text tone="danger">{actions.rest.error.message}</Text> : null}
        <Button
          label={t(kind === 'short' ? 'rest.finishShort' : 'rest.finishLong')}
          disabled={actions.rest.isPending}
          onPress={finish}
        />
      </Screen>
    </>
  );
}
