import { SectionHeader } from '@/components/ui/SectionHeader';
import { useRouter, type Href } from 'expo-router';
import { View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { omitByPrefix } from '@/features/creation/choices';
import { OptionCard } from '@/features/creation/components/OptionCard';
import { WizardStep } from '@/features/creation/components/WizardStep';
import {
  useClassCreation,
  useClassDetail,
  useClassOptions,
} from '@/features/creation/hooks/use-creation-data';
import { nextStep, stepPosition, stepRoute } from '@/features/creation/steps';
import { useT } from '@/i18n';
import { refLabel } from '@/lib/ref-label';
import { useCreationDraft } from '@/stores/creation-draft';

export default function ClassStep() {
  const t = useT();
  const router = useRouter();
  const draft = useCreationDraft((s) => s.draft);
  const patch = useCreationDraft((s) => s.patch);
  const classes = useClassOptions();
  const cls = useClassCreation(draft.classRef);
  const detail = useClassDetail(draft.classRef);
  const guided = draft.mode === 'guided';

  const needsSubclass =
    guided && (cls.data?.level1Subclasses.length ?? 0) > 0 && !draft.subclassRef;
  let blocked: string | null = null;
  if (!draft.classRef || cls.isPending) blocked = t('creation.pickClass');
  else if (needsSubclass) blocked = t('creation.pickSubclass');

  const next = nextStep(draft.mode, cls.data ?? null, 'class');
  return (
    <WizardStep
      title={t('creation.classTitle')}
      progress={stepPosition(draft.mode, cls.data ?? null, 'class')}
      blockedReason={blocked}
      onNext={() => router.push(stepRoute(next ?? 'review') as Href)}
    >
      <View style={{ gap: 8 }}>
        {(classes.data ?? []).map((c) => (
          <OptionCard
            key={c.index}
            title={c.name}
            subtitle={c.subtitle}
            selected={draft.classRef === `srd:${c.index}`}
            onPress={() =>
              patch({
                classRef: `srd:${c.index}`,
                subclassRef: null,
                choices: omitByPrefix(draft.choices, 'class:', 'feature:'),
                cantrips: [],
                spells: [],
              })
            }
          />
        ))}
      </View>

      {detail.data ? (
        <View style={{ gap: 4 }}>
          <Text variant="label">{t('creation.hitDie', { die: detail.data.hitDie })}</Text>
          <Text variant="label" tone="muted">
            {t('creation.savingThrows', {
              list: detail.data.savingThrows.map((s) => s.toUpperCase()).join(', '),
            })}
          </Text>
          <Text variant="label" tone="muted">
            {t('creation.proficiencies', {
              list: detail.data.proficiencyIndexes
                .filter((p) => !p.startsWith('saving-throw-') && !p.startsWith('skill-'))
                .map(refLabel)
                .join(', '),
            })}
          </Text>
        </View>
      ) : null}

      {guided && cls.data && cls.data.level1Subclasses.length > 0 ? (
        <View style={{ gap: 8 }}>
          <SectionHeader>{t('creation.subclass')}</SectionHeader>
          {cls.data.level1Subclasses.map((s) => (
            <OptionCard
              key={s.index}
              title={s.name}
              selected={draft.subclassRef === `srd:${s.index}`}
              onPress={() => patch({ subclassRef: `srd:${s.index}` })}
            />
          ))}
        </View>
      ) : null}
    </WizardStep>
  );
}
