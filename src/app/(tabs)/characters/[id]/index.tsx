import { Stack, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Screen } from '@/components/ui/Screen';
import { Snackbar } from '@/components/ui/Snackbar';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Text } from '@/components/ui/Text';
import { BreakdownSheet, type BreakdownTarget } from '@/features/sheet/components/BreakdownSheet';
import {
  AbilityGrid,
  SavesList,
  SheetHeader,
  SkillsList,
} from '@/features/sheet/components/SheetParts';
import { HpCard } from '@/features/sheet/components/HpCard';
import {
  AttacksList,
  ConditionsEditor,
  ExhaustionStepper,
  InspirationToggle,
} from '@/features/sheet/components/CombatParts';
import { useConditions } from '@/features/compendium/hooks/use-srd';
import { FeaturesList, ProficienciesList } from '@/features/sheet/components/FeaturesList';
import { useCharacterSheet } from '@/features/sheet/hooks/use-character-sheet';
import { useFeatureDetails } from '@/features/sheet/hooks/use-feature-details';
import { useSheetRoller } from '@/features/sheet/hooks/use-sheet-roller';
import { useSheetActions } from '@/features/sheet/hooks/use-sheet-actions';
import { SHEET_TABS, parseTab, type SheetTab } from '@/features/sheet/tabs';
import { useT } from '@/i18n';

export default function CharacterSheet() {
  const t = useT();
  const router = useRouter();
  const { id, tab: tabParam } = useLocalSearchParams<{ id: string; tab?: string }>();
  const tab = parseTab(tabParam);
  const { data, isPending } = useCharacterSheet(id);
  const actions = useSheetActions(id);
  const roller = useSheetRoller(id);
  const conditions = useConditions();
  const featureDetails = useFeatureDetails(data?.sheet.features ?? []);
  const [target, setTarget] = useState<BreakdownTarget | null>(null);

  if (isPending) return <Screen>{null}</Screen>;
  if (!data) {
    return (
      <Screen>
        <EmptyState title={t('sheet.notFound')} message={t('sheet.notFoundMessage')} />
      </Screen>
    );
  }

  const { sheet } = data;
  const subtitle = [data.raceName, data.classLine].filter(Boolean).join(' ');

  return (
    <>
      <Stack.Screen options={{ title: sheet.name }} />
      <Screen>
        <View>
          <Text variant="title" accessibilityRole="header">
            {sheet.name}
          </Text>
          <Text tone="muted">{subtitle}</Text>
        </View>

        <SegmentedControl<SheetTab>
          options={SHEET_TABS.map((value) => ({ value, label: t(`sheet.tabs.${value}`) }))}
          value={tab}
          onChange={(next) => router.setParams({ tab: next })}
        />

        {tab === 'overview' ? (
          <>
            <SheetHeader sheet={sheet} open={setTarget} />
            <Text variant="title" accessibilityRole="header">
              {t('sheet.abilities')}
            </Text>
            <AbilityGrid sheet={sheet} open={setTarget} />
            <Text variant="title" accessibilityRole="header">
              {t('sheet.saves')}
            </Text>
            <SavesList sheet={sheet} open={setTarget} onRoll={roller.check} />
            <Button
              label={t('levelUp.button')}
              onPress={() => router.push(`/characters/${id}/level-up` as Href)}
            />
            <Button
              label={t('edit.button')}
              variant="secondary"
              onPress={() => router.push(`/characters/${id}/edit` as Href)}
            />
          </>
        ) : null}

        {tab === 'skills' ? (
          <>
            <Text variant="title" accessibilityRole="header">
              {t('sheet.skills')}
            </Text>
            <SkillsList sheet={sheet} open={setTarget} onRoll={roller.check} />
          </>
        ) : null}

        {tab === 'combat' ? (
          <>
            <HpCard
              state={{
                current: sheet.hp.current,
                temp: sheet.hp.temp,
                max: sheet.hp.max.value,
                deathSuccess: data.aggregate.character.deathSuccess,
                deathFail: data.aggregate.character.deathFail,
              }}
              onChange={actions.setHp}
            />
            <Text variant="title" accessibilityRole="header">
              {t('combat.attacks')}
            </Text>
            <AttacksList
              attacks={sheet.attacks}
              onAttack={roller.attack}
              onDamage={roller.damage}
            />
            <Text variant="title" accessibilityRole="header">
              {t('combat.conditions')}
            </Text>
            <ConditionsEditor
              conditions={(conditions.data ?? []).map((c) => ({ index: c.index, name: c.name }))}
              active={data.aggregate.conditions.map((c) => c.conditionRef)}
              onToggle={actions.setCondition}
            />
            <ExhaustionStepper
              level={data.aggregate.character.exhaustion}
              onChange={actions.setExhaustion}
            />
            <InspirationToggle
              on={data.aggregate.character.inspiration === 1}
              onChange={actions.setInspiration}
            />
          </>
        ) : null}
        {tab === 'features' ? (
          <>
            <Text variant="title" accessibilityRole="header">
              {t('features.proficiencies')}
            </Text>
            <ProficienciesList proficiencies={sheet.proficiencies} />
            <FeaturesList
              traits={featureDetails.data?.traits ?? []}
              features={featureDetails.data?.features ?? []}
              applied={sheet.appliedEffects}
            />
            <Button
              label={t('features.manageModifiers')}
              variant="secondary"
              onPress={() => router.push(`/characters/${id}/modifiers` as Href)}
            />
          </>
        ) : null}
        {!['overview', 'skills', 'combat', 'features'].includes(tab) ? (
          <EmptyState title={t(`sheet.tabs.${tab}`)} message={t('sheet.comingSoon')} />
        ) : null}
      </Screen>
      <BreakdownSheet target={target} onClose={() => setTarget(null)} />
      <Snackbar message={roller.message} onDismiss={roller.dismiss} />
    </>
  );
}
