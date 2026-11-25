import { SectionHeader } from '@/components/ui/SectionHeader';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { Screen } from '@/components/ui/Screen';
import { ScreenSkeleton } from '@/components/ui/Skeleton';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Stepper } from '@/components/ui/Stepper';
import { Text } from '@/components/ui/Text';
import { ABILITY_KEYS, type AbilityKey } from '@/domain/enums';
import { OptionCard } from '@/features/creation/components/OptionCard';
import { useCharacterSheet } from '@/features/sheet/hooks/use-character-sheet';
import { useFeatureDetails } from '@/features/sheet/hooks/use-feature-details';
import { useApplyLevelUp, useLevelUpPlans } from '@/features/sheet/hooks/use-level-up';
import { asiFromPicks, rollDie, toggleAsiPick, type AsiMode } from '@/features/sheet/level-up-ui';
import { useT } from '@/i18n';
import { useSettings } from '@/stores/settings';
import { refLabel } from '@/lib/ref-label';
import { levelHpGain, validateAsi } from '@/rules/level-up';
import { abilityName, skillName } from '@/i18n/names';

export default function LevelUp() {
  const t = useT();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, isPending } = useCharacterSheet(id);
  const plans = useLevelUpPlans(data);
  const apply = useApplyLevelUp(id);

  const [classIndex, setClassIndex] = useState<string | null>(null);
  const hpMethod = useSettings((s) => s.hpMethod);
  // Manual means choosing the die result yourself, which is the roll screen with a stepper.
  const defaultMode: 'average' | 'roll' = hpMethod === 'average' ? 'average' : 'roll';
  const [hpMode, setHpMode] = useState<'average' | 'roll'>(defaultMode);
  const [rolled, setRolled] = useState(1);
  const [subclass, setSubclass] = useState<string | null>(null);
  const [asiMode, setAsiMode] = useState<AsiMode>('one');
  const [picks, setPicks] = useState<AbilityKey[]>([]);
  const [skillPicks, setSkillPicks] = useState<string[]>([]);

  const chosen = plans.data?.find((p) => p.classIndex === classIndex);
  const plan = chosen?.plan;
  const features = useFeatureDetails(plan?.features ?? []);

  if (isPending) return <ScreenSkeleton />;
  if (!data)
    return (
      <Screen>
        <EmptyState title={t('sheet.notFound')} message={t('sheet.notFoundMessage')} />
      </Screen>
    );

  const sheet = data.sheet;
  const scores = Object.fromEntries(
    ABILITY_KEYS.map((a) => [a, sheet.abilities[a].score.value]),
  ) as Record<AbilityKey, number>;
  const conMod = sheet.abilities.con.modifier;
  const hpDie = plan ? (hpMode === 'average' ? plan.hp.average : rolled) : 0;
  const gain = plan ? levelHpGain(plan.hp.hitDie, conMod, hpDie) : 0;
  const asiChoice = asiFromPicks(asiMode, picks);
  const asiError = plan?.asi ? validateAsi(scores, asiChoice) : null;

  // A first level in Bard, Ranger or Rogue lets the character pick a skill they do not have yet.
  const skillChoice = plan?.skillChoices[0];
  const skillOptions = (skillChoice?.from ?? []).filter(
    (s) => (sheet.skills[s.replace(/^skill-/, '')]?.level ?? 'none') === 'none',
  );
  const skillsNeeded = skillChoice ? Math.min(skillChoice.choose, skillOptions.length) : 0;
  const toggleSkill = (s: string) =>
    setSkillPicks((prev) =>
      prev.includes(s)
        ? prev.filter((p) => p !== s)
        : prev.length < (skillChoice?.choose ?? 0)
          ? [...prev, s]
          : prev,
    );

  let blocked: string | null = null;
  if (!plan) blocked = t('levelUp.pickClass');
  else if (plan.blockedReasons.length > 0) blocked = plan.blockedReasons[0]!;
  else if (plan.subclass.required && !subclass) blocked = t('creation.pickSubclass');
  else if (asiError) blocked = asiError;
  else if (skillPicks.length < skillsNeeded)
    blocked = t('levelUp.pickSkills', { count: skillsNeeded });

  const confirm = () => {
    if (!plan || !chosen || blocked) return;
    apply.mutate(
      {
        classRef: `srd:${plan.classIndex}`,
        hitDie: plan.hp.hitDie,
        hpDie,
        hpGain: gain,
        subclassRef: plan.subclass.required ? `srd:${subclass}` : null,
        asi: plan.asi ? asiChoice : null,
        proficiencies: plan.proficienciesGained,
        skills: skillPicks,
      },
      { onSuccess: () => router.back() },
    );
  };

  return (
    <>
      <Stack.Screen options={{ title: t('levelUp.title') }} />
      <Screen>
        <Text>{t('levelUp.intro', { name: sheet.name, level: sheet.totalLevel })}</Text>

        <SectionHeader>{t('levelUp.chooseClass')}</SectionHeader>
        <View style={{ gap: 8 }}>
          {(plans.data ?? []).map((c) => (
            <OptionCard
              key={c.classIndex}
              title={
                c.current
                  ? `${c.name} (${t('levelUp.levelN', { level: c.plan.newClassLevel - 1 })})`
                  : c.name
              }
              subtitle={
                c.plan.blockedReasons[0] ??
                (c.current ? t('levelUp.continue') : t('levelUp.multiclass'))
              }
              selected={classIndex === c.classIndex}
              disabled={c.plan.blockedReasons.length > 0}
              onPress={() => {
                setClassIndex(c.classIndex);
                setSkillPicks([]);
                setSubclass(null);
                setPicks([]);
                setHpMode(defaultMode);
                if (defaultMode === 'roll' && hpMethod === 'roll') {
                  setRolled(rollDie(c.plan.hp.hitDie));
                } else if (defaultMode === 'roll') {
                  setRolled(c.plan.hp.average);
                }
              }}
            />
          ))}
        </View>

        {plan && plan.blockedReasons.length === 0 ? (
          <View style={{ gap: 16 }}>
            <SectionHeader>
              {t('levelUp.gains', { class: chosen!.name, level: plan.newClassLevel })}
            </SectionHeader>

            {features.data && features.data.features.length > 0 ? (
              <Card>
                {features.data.features.map((f) => (
                  <Text key={f.index} variant="label">
                    {f.name}
                  </Text>
                ))}
              </Card>
            ) : null}

            <View style={{ gap: 8 }}>
              <Text variant="label" tone="muted">
                {t('levelUp.hitPoints', { die: plan.hp.hitDie })}
              </Text>
              <SegmentedControl<'average' | 'roll'>
                options={[
                  { value: 'average', label: t('levelUp.average', { value: plan.hp.average }) },
                  { value: 'roll', label: t('levelUp.roll') },
                ]}
                value={hpMode}
                onChange={(m) => {
                  setHpMode(m);
                  if (m === 'roll') setRolled(rollDie(plan.hp.hitDie));
                }}
              />
              {hpMode === 'roll' ? (
                <View style={{ gap: 8 }}>
                  <Stepper
                    label={t('levelUp.dieResult')}
                    value={rolled}
                    min={1}
                    max={plan.hp.hitDie}
                    onChange={setRolled}
                  />
                  <Button
                    label={t('levelUp.rollAgain')}
                    variant="secondary"
                    onPress={() => setRolled(rollDie(plan.hp.hitDie))}
                  />
                </View>
              ) : null}
              <Text accessibilityLiveRegion="polite">
                {t('levelUp.hpGain', { count: gain, con: conMod })}
              </Text>
            </View>

            {plan.subclass.required ? (
              <View style={{ gap: 8 }}>
                <SectionHeader>{t('creation.subclass')}</SectionHeader>
                {plan.subclass.options.map((s) => (
                  <OptionCard
                    key={s}
                    title={refLabel(s)}
                    selected={subclass === s}
                    onPress={() => setSubclass(s)}
                  />
                ))}
              </View>
            ) : null}

            {plan.asi ? (
              <View style={{ gap: 8 }}>
                <SectionHeader>{t('levelUp.asiTitle')}</SectionHeader>
                <SegmentedControl<AsiMode>
                  options={[
                    { value: 'one', label: t('levelUp.asiOne') },
                    { value: 'two', label: t('levelUp.asiTwo') },
                  ]}
                  value={asiMode}
                  onChange={(m) => {
                    setAsiMode(m);
                    setPicks([]);
                  }}
                />
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {ABILITY_KEYS.map((a) => (
                    <Chip
                      key={a}
                      label={`${abilityName(a)} ${scores[a]}`}
                      selected={picks.includes(a)}
                      onPress={() => setPicks(toggleAsiPick(asiMode, picks, a))}
                    />
                  ))}
                </View>
              </View>
            ) : null}

            {skillOptions.length > 0 && skillChoice ? (
              <View style={{ gap: 8 }}>
                <Text variant="label" tone="muted">
                  {t('levelUp.skillChoice', { count: skillsNeeded })}
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {skillOptions.map((s) => (
                    <Chip
                      key={s}
                      label={skillName(s.replace(/^skill-/, ''))}
                      selected={skillPicks.includes(s)}
                      onPress={() => toggleSkill(s)}
                    />
                  ))}
                </View>
              </View>
            ) : null}

            {plan.proficienciesGained.length > 0 ? (
              <Text variant="label" tone="muted">
                {t('levelUp.proficiencies', {
                  list: plan.proficienciesGained.map(refLabel).join(', '),
                })}
              </Text>
            ) : null}
            {plan.cantripsGained + plan.spellsGained > 0 ? (
              <Text variant="label" tone="muted">
                {t('levelUp.spells', { cantrips: plan.cantripsGained, spells: plan.spellsGained })}
              </Text>
            ) : null}
          </View>
        ) : null}

        {blocked ? (
          <Text variant="label" tone="muted" accessibilityLiveRegion="polite">
            {blocked}
          </Text>
        ) : null}
        {apply.error ? <Text tone="danger">{apply.error.message}</Text> : null}
        <Button
          testID="level-up-confirm"
          label={t('levelUp.confirm')}
          disabled={!!blocked || apply.isPending}
          onPress={confirm}
        />
      </Screen>
    </>
  );
}
