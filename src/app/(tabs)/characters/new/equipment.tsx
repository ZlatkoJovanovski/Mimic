import { useRouter, type Href } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Stepper } from '@/components/ui/Stepper';
import { Text } from '@/components/ui/Text';
import { incompleteChoices } from '@/features/creation/choices';
import { ChoicePicker } from '@/features/creation/components/ChoicePicker';
import { WizardStep } from '@/features/creation/components/WizardStep';
import type { EquipmentDraft } from '@/features/creation/draft';
import { useClassCreation } from '@/features/creation/hooks/use-creation-data';
import { nextStep, stepPosition, stepRoute } from '@/features/creation/steps';
import { useT } from '@/i18n';
import { refLabel } from '@/lib/ref-label';
import { averageStartingGold } from '@/rules/quick-build';
import { useCreationDraft } from '@/stores/creation-draft';

export default function EquipmentStep() {
  const t = useT();
  const router = useRouter();
  const draft = useCreationDraft((s) => s.draft);
  const patch = useCreationDraft((s) => s.patch);
  const setChoice = useCreationDraft((s) => s.setChoice);
  const cls = useClassCreation(draft.classRef);
  const eq = draft.equipment;
  const setEq = (changes: Partial<EquipmentDraft>) => patch({ equipment: { ...eq, ...changes } });
  const average = averageStartingGold(cls.data?.index ?? '');

  const prompts = cls.data?.equipmentChoices ?? [];
  const blocked =
    eq.mode === 'class' && incompleteChoices(prompts, draft.choices).length > 0
      ? t('creation.finishChoices')
      : null;

  const fixed = (cls.data?.fixedEquipment ?? []).map((f) =>
    f.count > 1 ? `${refLabel(f.ref)} x${f.count}` : refLabel(f.ref),
  );
  const next = nextStep(draft.mode, cls.data ?? null, 'equipment');
  return (
    <WizardStep
      title={t('creation.equipmentTitle')}
      progress={stepPosition(draft.mode, cls.data ?? null, 'equipment')}
      blockedReason={blocked}
      onNext={() => router.push(stepRoute(next ?? 'review') as Href)}
    >
      <SegmentedControl<EquipmentDraft['mode']>
        options={[
          { value: 'class', label: t('creation.equipment.class') },
          { value: 'gold', label: t('creation.equipment.gold') },
          { value: 'later', label: t('creation.equipment.later') },
        ]}
        value={eq.mode}
        onChange={(mode) =>
          setEq({ mode, gold: mode === 'gold' && eq.gold === 0 ? average : eq.gold })
        }
      />
      <Text variant="label" tone="muted">
        {
          {
            class: t('creation.equipment.classHelp'),
            gold: t('creation.equipment.goldHelp'),
            later: t('creation.equipment.laterHelp'),
          }[eq.mode]
        }
      </Text>

      {eq.mode === 'class' ? (
        <View style={{ gap: 16 }}>
          {fixed.length > 0 ? (
            <Text variant="label">
              {t('creation.equipment.fixed', { items: fixed.join(', ') })}
            </Text>
          ) : null}
          {prompts.map((c) => (
            <ChoicePicker
              key={c.id}
              choice={c}
              picked={draft.choices[c.id] ?? []}
              onChange={(p) => setChoice(c.id, p)}
            />
          ))}
          <Text variant="label" tone="muted">
            {t('creation.equipment.anyChosenLater')}
          </Text>
        </View>
      ) : null}

      {eq.mode === 'gold' ? (
        <View style={{ gap: 12 }}>
          <Button
            label={t('creation.equipment.useAverage', { gold: average })}
            variant="secondary"
            onPress={() => setEq({ gold: average })}
          />
          <Text variant="label" tone="muted">
            {t('creation.equipment.goldAmount')}
          </Text>
          <Stepper
            label={t('creation.equipment.goldAmount')}
            value={eq.gold}
            min={0}
            max={1000}
            step={5}
            onChange={(gold) => setEq({ gold })}
          />
        </View>
      ) : null}
    </WizardStep>
  );
}
