import { useRouter, type Href } from 'expo-router';
import { View } from 'react-native';

import { Markdown } from '@/components/ui/Markdown';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Text } from '@/components/ui/Text';
import type { Choice } from '@/domain/srd';
import { incompleteChoices, omitByPrefix } from '@/features/creation/choices';
import { ChoicePicker } from '@/features/creation/components/ChoicePicker';
import { LabeledInput } from '@/features/creation/components/LabeledInput';
import { OptionCard } from '@/features/creation/components/OptionCard';
import { WizardStep } from '@/features/creation/components/WizardStep';
import type { CustomBackground } from '@/features/creation/draft';
import {
  useBackgroundCreation,
  useBackgroundOptions,
  useClassCreation,
  useLanguageOptions,
} from '@/features/creation/hooks/use-creation-data';
import { backgroundStepSchema } from '@/features/creation/schema';
import { nextStep, stepPosition, stepRoute } from '@/features/creation/steps';
import { useT } from '@/i18n';
import { refLabel } from '@/lib/ref-label';
import { SKILL_INDEXES } from '@/rules/skills';
import { useCreationDraft } from '@/stores/creation-draft';

const emptyCustom = (): CustomBackground => ({
  name: '',
  skills: [],
  tools: [],
  languages: [],
  feature: '',
});
const SKILL_CHOICE: Choice = {
  id: 'custom-background:skills',
  choose: 2,
  options: SKILL_INDEXES.map((s) => ({ ref: s, label: refLabel(s) })),
};

export default function BackgroundStep() {
  const t = useT();
  const router = useRouter();
  const draft = useCreationDraft((s) => s.draft);
  const patch = useCreationDraft((s) => s.patch);
  const setChoice = useCreationDraft((s) => s.setChoice);
  const options = useBackgroundOptions();
  const bg = useBackgroundCreation(draft.backgroundRef);
  const cls = useClassCreation(draft.classRef);
  const languages = useLanguageOptions();
  const custom = draft.customBackground;
  const mode = custom ? 'custom' : 'srd';

  const setCustom = (changes: Partial<CustomBackground>) =>
    patch({ customBackground: { ...(custom ?? emptyCustom()), ...changes } });

  const result = backgroundStepSchema.safeParse({
    backgroundRef: draft.backgroundRef,
    customBackground: custom,
  });
  let blocked: string | null = null;
  if (!result.success)
    blocked = result.error.issues[0]?.message ?? t('creation.background.pickSrdOrCustom');
  else if (custom && custom.skills.length !== 2) blocked = t('creation.background.skills');
  else if (
    bg.data?.languageChoice &&
    incompleteChoices([bg.data.languageChoice], draft.choices).length > 0
  ) {
    blocked = t('creation.finishChoices');
  }

  const next = nextStep(draft.mode, cls.data ?? null, 'background');
  return (
    <WizardStep
      title={t('creation.backgroundTitle')}
      progress={stepPosition(draft.mode, cls.data ?? null, 'background')}
      blockedReason={blocked}
      onNext={() => router.push(stepRoute(next ?? 'review') as Href)}
    >
      <SegmentedControl<'srd' | 'custom'>
        options={[
          { value: 'srd', label: t('creation.background.srd') },
          { value: 'custom', label: t('creation.background.custom') },
        ]}
        value={mode}
        onChange={(m) =>
          m === 'custom'
            ? patch({
                backgroundRef: null,
                customBackground: custom ?? emptyCustom(),
                choices: omitByPrefix(draft.choices, 'background:'),
              })
            : patch({ customBackground: null })
        }
      />

      {mode === 'srd' ? (
        <View style={{ gap: 8 }}>
          {(options.data ?? []).map((b) => (
            <OptionCard
              key={b.index}
              title={b.name}
              selected={draft.backgroundRef === `srd:${b.index}`}
              onPress={() =>
                patch({
                  backgroundRef: `srd:${b.index}`,
                  customBackground: null,
                  choices: omitByPrefix(draft.choices, 'background:'),
                })
              }
            />
          ))}
          {bg.data ? (
            <View style={{ gap: 8 }}>
              <Text variant="label" tone="muted">
                {bg.data.skills.map((s) => refLabel(s)).join(', ')}
              </Text>
              <Markdown>{bg.data.desc}</Markdown>
              {bg.data.languageChoice ? (
                <ChoicePicker
                  choice={bg.data.languageChoice}
                  picked={draft.choices[bg.data.languageChoice.id] ?? []}
                  onChange={(p) => setChoice(bg.data!.languageChoice!.id, p)}
                />
              ) : null}
            </View>
          ) : null}
        </View>
      ) : (
        <View style={{ gap: 16 }}>
          <LabeledInput
            label={t('creation.background.name')}
            value={custom?.name ?? ''}
            onChangeText={(name) => setCustom({ name })}
          />
          <ChoicePicker
            choice={SKILL_CHOICE}
            heading={t('creation.background.skills')}
            picked={custom?.skills ?? []}
            onChange={(skills) => setCustom({ skills })}
          />
          <ChoicePicker
            choice={{ id: 'custom-background:languages', choose: 2, options: languages.data ?? [] }}
            heading={t('creation.background.languages')}
            picked={custom?.languages ?? []}
            onChange={(l) => setCustom({ languages: l })}
          />
          <LabeledInput
            label={t('creation.background.tools')}
            placeholder={t('creation.background.toolsPlaceholder')}
            value={(custom?.tools ?? []).join(', ')}
            onChangeText={(v) =>
              setCustom({
                tools: v
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean),
              })
            }
          />
          <LabeledInput
            label={t('creation.background.feature')}
            placeholder={t('creation.background.featurePlaceholder')}
            multiline
            value={custom?.feature ?? ''}
            onChangeText={(feature) => setCustom({ feature })}
          />
        </View>
      )}
    </WizardStep>
  );
}
