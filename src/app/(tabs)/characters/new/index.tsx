import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter, type Href } from 'expo-router';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import type { z } from 'zod';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import type { CreationMode } from '@/features/creation/draft';
import { WizardStep } from '@/features/creation/components/WizardStep';
import { basicsSchema } from '@/features/creation/schema';
import { stepPosition, stepRoute } from '@/features/creation/steps';
import { useT } from '@/i18n';
import { useCreationDraft } from '@/stores/creation-draft';

const nameOnly = basicsSchema.pick({ name: true });
type FormValues = z.infer<typeof nameOnly>;

export default function NewCharacterBasics() {
  const t = useT();
  const router = useRouter();
  const draft = useCreationDraft((s) => s.draft);
  const patch = useCreationDraft((s) => s.patch);
  const reset = useCreationDraft((s) => s.reset);

  const {
    control,
    handleSubmit,
    reset: resetForm,
    formState,
  } = useForm<FormValues>({
    resolver: zodResolver(nameOnly),
    defaultValues: { name: draft.name },
    mode: 'onChange',
  });

  const hasProgress = !!(draft.raceRef || draft.classRef);
  const next = handleSubmit((values) => {
    patch({ name: values.name.trim() });
    router.push(stepRoute('race') as Href);
  });

  return (
    <WizardStep
      title={t('creation.basicsTitle')}
      progress={stepPosition(draft.mode, null, 'index')}
      onNext={() => void next()}
      blockedReason={formState.isValid ? null : t('creation.nameLabel')}
    >
      {hasProgress ? (
        <Card>
          <Text>
            {draft.name
              ? t('creation.unfinished', { name: draft.name })
              : t('creation.unfinishedUnnamed')}
          </Text>
          <Button
            label={t('creation.startOver')}
            variant="secondary"
            onPress={() => {
              reset();
              resetForm({ name: '' });
            }}
          />
        </Card>
      ) : null}

      <TextField
        control={control}
        name="name"
        testID="character-name"
        label={t('creation.nameLabel')}
        placeholder={t('creation.namePlaceholder')}
        autoCapitalize="words"
        maxLength={80}
      />

      <View style={{ gap: 8 }}>
        <Text variant="label" tone="muted">
          {t('creation.modeLabel')}
        </Text>
        <SegmentedControl<CreationMode>
          options={[
            { value: 'quick', label: t('creation.modeQuick') },
            { value: 'guided', label: t('creation.modeGuided') },
          ]}
          value={draft.mode}
          onChange={(mode) => patch({ mode })}
        />
        <Text variant="label" tone="muted">
          {draft.mode === 'quick' ? t('creation.modeQuickHelp') : t('creation.modeGuidedHelp')}
        </Text>
      </View>
    </WizardStep>
  );
}
