import { Stack, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Screen } from '@/components/ui/Screen';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useTheme } from '@/theme/use-theme';
import { ScreenSkeleton } from '@/components/ui/Skeleton';
import { Snackbar } from '@/components/ui/Snackbar';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Text } from '@/components/ui/Text';
import { BreakdownSheet, type BreakdownTarget } from '@/features/sheet/components/BreakdownSheet';
import {
  AbilityGrid,
  SavesList,
  ArmorNotice,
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
import { ConcentrationBanner } from '@/features/spells/components/ConcentrationBanner';
import { ResourceTracker } from '@/features/rest/components/ResourceTracker';
import { useRestActions, useRestData } from '@/features/rest/hooks/use-rest';
import { CharacterNotes } from '@/features/journal/components/CharacterNotes';
import { InventoryTab } from '@/features/inventory/components/InventoryTab';
import { useInventory } from '@/features/inventory/hooks/use-inventory';
import { SpellsTab } from '@/features/spells/components/SpellsTab';
import { useSpellActions, useSpellcasting } from '@/features/spells/hooks/use-spellcasting';
import { concentrationDC } from '@/rules/spells/casting';
import { useSheetRoller } from '@/features/sheet/hooks/use-sheet-roller';
import { useSheetActions } from '@/features/sheet/hooks/use-sheet-actions';
import { SHEET_TABS, parseTab, type SheetTab } from '@/features/sheet/tabs';
import { useT } from '@/i18n';
import { refLabel } from '@/lib/ref-label';

export default function CharacterSheet() {
  const t = useT();
  const theme = useTheme();
  const router = useRouter();
  const { id, tab: tabParam } = useLocalSearchParams<{ id: string; tab?: string }>();
  const tab = parseTab(tabParam);
  const { data, isPending } = useCharacterSheet(id);
  const actions = useSheetActions(id);
  const roller = useSheetRoller(id);
  const spellcasting = useSpellcasting(data);
  const inventory = useInventory(data);
  const rest = useRestData(data);
  const restActions = useRestActions(id);
  const spellActions = useSpellActions(id);
  const [concDC, setConcDC] = useState<number | null>(null);
  const conditions = useConditions();
  const featureDetails = useFeatureDetails(data?.sheet.features ?? []);
  const [target, setTarget] = useState<BreakdownTarget | null>(null);

  if (isPending) return <ScreenSkeleton />;
  if (!data) {
    return (
      <Screen>
        <EmptyState title={t('sheet.notFound')} message={t('sheet.notFoundMessage')} />
      </Screen>
    );
  }

  const { sheet } = data;
  const concName = spellcasting?.concentrationRef
    ? (spellcasting.spells.find((s) => s.spellRef === spellcasting.concentrationRef)?.name ??
      refLabel(spellcasting.concentrationRef))
    : null;
  const onHpChange = (next: Parameters<typeof actions.setHp>[0]) => {
    const lost = sheet.hp.current + sheet.hp.temp - (next.current + next.temp);
    if (lost > 0 && spellcasting?.concentrationRef) setConcDC(concentrationDC(lost));
    actions.setHp(next);
  };
  const rollConcSave = () => {
    roller.check(t('spells.concentrationSave', { dc: concDC ?? 10 }), sheet.saves.con.value);
    setConcDC(null);
  };
  const subtitle = [data.raceName, data.classLine].filter(Boolean).join(' ');

  return (
    <>
      <Stack.Screen options={{ title: sheet.name }} />
      <Screen>
        <View
          style={{
            backgroundColor: theme.colors.primary,
            borderRadius: theme.radius.lg,
            padding: theme.space.lg,
            gap: 2,
            ...theme.elevation.card,
          }}
        >
          <Text variant="display" tone="onPrimary" accessibilityRole="header" numberOfLines={2}>
            {sheet.name}
          </Text>
          <Text tone="onPrimary">{subtitle}</Text>
        </View>

        <SegmentedControl<SheetTab>
          options={SHEET_TABS.map((value) => ({ value, label: t(`sheet.tabs.${value}`) }))}
          value={tab}
          onChange={(next) => router.setParams({ tab: next })}
          testIDPrefix="sheet-tab"
        />

        {tab === 'overview' ? (
          <>
            <SheetHeader sheet={sheet} open={setTarget} />
            <ArmorNotice sheet={sheet} />
            <SectionHeader>{t('sheet.abilities')}</SectionHeader>
            <AbilityGrid sheet={sheet} open={setTarget} onRoll={roller.check} />
            <SectionHeader>{t('sheet.saves')}</SectionHeader>
            <SavesList sheet={sheet} open={setTarget} onRoll={roller.check} />
            <Button
              testID="level-up-open"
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
            <SectionHeader>{t('sheet.skills')}</SectionHeader>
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
              onChange={onHpChange}
            />
            {spellcasting?.concentrationRef && concDC !== null ? (
              <ConcentrationBanner
                spellName={concName ?? ''}
                saveDC={concDC}
                onRollSave={rollConcSave}
                onEnd={() => {
                  spellActions.endConcentration.mutate();
                  setConcDC(null);
                }}
              />
            ) : null}
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              <Button
                label={t('rest.shortButton')}
                variant="secondary"
                onPress={() => router.push(`/characters/${id}/rest?kind=short` as Href)}
              />
              <Button
                label={t('rest.longButton')}
                variant="secondary"
                onPress={() => router.push(`/characters/${id}/rest?kind=long` as Href)}
              />
            </View>
            {rest && rest.resources.length > 0 ? (
              <>
                <SectionHeader>{t('rest.resources')}</SectionHeader>
                <ResourceTracker
                  resources={rest.resources}
                  onChange={(r, current) =>
                    restActions.resource.mutate({
                      def: { key: r.key, name: r.name, resetOn: r.resetOn },
                      current,
                    })
                  }
                />
              </>
            ) : null}
            <SectionHeader>{t('combat.attacks')}</SectionHeader>
            <AttacksList
              attacks={sheet.attacks}
              onAttack={roller.attack}
              onDamage={(a, crit, two) => roller.damage(a, crit, two)}
            />
            <SectionHeader>{t('combat.conditions')}</SectionHeader>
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
            <SectionHeader>{t('features.proficiencies')}</SectionHeader>
            <ProficienciesList proficiencies={sheet.proficiencies} />
            <FeaturesList
              traits={featureDetails.data?.traits ?? []}
              features={featureDetails.data?.features ?? []}
              applied={sheet.appliedEffects}
              homebrew={data.homebrewFeatures.map((f) => ({
                index: `hb:${f.id}`,
                name: f.name,
                desc: f.data.desc,
                level: null,
                classIndex: null,
              }))}
            />
            <Button
              label={t('features.manageHomebrew')}
              variant="secondary"
              onPress={() => router.push(`/characters/${id}/homebrew-features` as Href)}
            />
            <Button
              label={t('features.manageModifiers')}
              variant="secondary"
              onPress={() => router.push(`/characters/${id}/modifiers` as Href)}
            />
          </>
        ) : null}
        {tab === 'spells' && spellcasting ? (
          <SpellsTab
            characterId={id}
            data={spellcasting}
            concentrationDC={concDC}
            castingBlocked={sheet.armorPenalties.spellcastingBlocked}
            onRollConcentrationSave={rollConcSave}
            onConcentrationEnded={() => setConcDC(null)}
          />
        ) : null}
        {tab === 'inventory' && inventory ? (
          <InventoryTab
            characterId={id}
            items={inventory}
            purse={{
              cp: data.aggregate.character.cp,
              sp: data.aggregate.character.sp,
              ep: data.aggregate.character.ep,
              gp: data.aggregate.character.gp,
              pp: data.aggregate.character.pp,
            }}
            load={sheet.encumbrance}
          />
        ) : null}
        {tab === 'notes' ? <CharacterNotes characterId={id} /> : null}
      </Screen>
      <BreakdownSheet target={target} onClose={() => setTarget(null)} />
      <Snackbar message={roller.message} onDismiss={roller.dismiss} />
    </>
  );
}
