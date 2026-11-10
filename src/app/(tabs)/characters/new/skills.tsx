import { useRouter, type Href } from 'expo-router';

import { Text } from '@/components/ui/Text';
import { incompleteChoices, pickedRefs, selectableOptions } from '@/features/creation/choices';
import { ChoicePicker } from '@/features/creation/components/ChoicePicker';
import { WizardStep } from '@/features/creation/components/WizardStep';
import {
  useBackgroundCreation,
  useClassCreation,
} from '@/features/creation/hooks/use-creation-data';
import { nextStep, stepPosition, stepRoute } from '@/features/creation/steps';
import { useT } from '@/i18n';
import { useCreationDraft } from '@/stores/creation-draft';

export default function SkillsStep() {
  const t = useT();
  const router = useRouter();
  const draft = useCreationDraft((s) => s.draft);
  const setChoice = useCreationDraft((s) => s.setChoice);
  const cls = useClassCreation(draft.classRef);
  const bg = useBackgroundCreation(draft.backgroundRef);

  const prompts = [...(cls.data?.proficiencyChoices ?? []), ...(cls.data?.featureChoices ?? [])];
  // Skills the background already grants cannot be picked again.
  const fromBackground = new Set<string>([
    ...(bg.data?.skills ?? []),
    ...(draft.customBackground?.skills ?? []).map((s) => `skill-${s}`),
  ]);

  const blocked =
    incompleteChoices(prompts, draft.choices).length > 0 ? t('creation.finishChoices') : null;
  const next = nextStep(draft.mode, cls.data ?? null, 'skills');
  return (
    <WizardStep
      title={t('creation.skillsTitle')}
      progress={stepPosition(draft.mode, cls.data ?? null, 'skills')}
      blockedReason={blocked}
      onNext={() => router.push(stepRoute(next ?? 'review') as Href)}
    >
      <Text variant="label" tone="muted">
        {t('creation.skills.intro')}
      </Text>
      {prompts.length === 0 ? <Text>{t('creation.skills.nothing')}</Text> : null}
      {prompts.map((c) => {
        const others = pickedRefs(
          draft.choices,
          prompts.filter((p) => p.id !== c.id).map((p) => p.id),
        );
        const taken = new Set([...fromBackground, ...others]);
        return (
          <ChoicePicker
            key={c.id}
            choice={c}
            picked={draft.choices[c.id] ?? []}
            taken={selectableOptions(c).some((o) => o.ref.startsWith('skill-')) ? taken : undefined}
            onChange={(p) => setChoice(c.id, p)}
          />
        );
      })}
    </WizardStep>
  );
}
