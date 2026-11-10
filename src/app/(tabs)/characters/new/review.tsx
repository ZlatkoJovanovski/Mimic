import { useRouter, type Href } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { getSrdDb } from '@/db/srd/client';
import { quickFill } from '@/features/creation/auto-fill';
import { buildNewCharacter, previewSnapshot, startingItems } from '@/features/creation/commit';
import { ReviewSummary } from '@/features/creation/components/ReviewSummary';
import { WizardStep } from '@/features/creation/components/WizardStep';
import {
  useClassCreation,
  useCommitDraft,
  useRaceCreation,
} from '@/features/creation/hooks/use-creation-data';
import { armorCategoryLookup } from '@/features/creation/load-data';
import { draftIssues } from '@/features/creation/schema';
import { stepPosition } from '@/features/creation/steps';
import { loadRulesLookups } from '@/features/sheet/rules-lookups';
import { useT } from '@/i18n';
import { refLabel } from '@/lib/ref-label';
import { deriveCharacter } from '@/rules/character/derive';
import { useCreationDraft } from '@/stores/creation-draft';

export default function ReviewStep() {
  const t = useT();
  const router = useRouter();
  const stored = useCreationDraft((s) => s.draft);
  const reset = useCreationDraft((s) => s.reset);
  const cls = useClassCreation(stored.classRef);
  const race = useRaceCreation(stored.raceRef);
  const commit = useCommitDraft();

  // Quick mode fills every remaining choice with defaults; Guided uses exactly what was chosen.
  const draft = useMemo(
    () =>
      stored.mode === 'quick' && cls.data && race.data
        ? quickFill(stored, cls.data, race.data)
        : stored,
    [stored, cls.data, race.data],
  );

  const preview = useMemo(() => {
    if (!cls.data || !race.data || !draft.classRef || !draft.raceRef) return null;
    try {
      const ctx = {
        cls: cls.data,
        race: race.data,
        armorCategory: armorCategoryLookup(getSrdDb()),
      };
      const snapshot = previewSnapshot(buildNewCharacter(draft, ctx, 0));
      const sheet = deriveCharacter(snapshot, loadRulesLookups(getSrdDb(), snapshot));
      return { ctx, sheet, items: startingItems(draft, cls.data) };
    } catch {
      return null;
    }
  }, [draft, cls.data, race.data]);

  const issues =
    cls.data && race.data ? draftIssues(draft, { cls: cls.data, race: race.data }) : [];
  const blocked =
    issues.length > 0 ? issues[0]!.message : !preview ? t('creation.review.loading') : null;

  const save = () => {
    if (!preview || !cls.data || !race.data) return;
    commit.mutate(
      { draft, cls: cls.data, race: race.data },
      {
        onSuccess: () => {
          reset();
          router.dismissTo('/characters' as Href);
        },
      },
    );
  };

  return (
    <WizardStep
      title={t('creation.reviewTitle')}
      progress={stepPosition(stored.mode, cls.data ?? null, 'review')}
      nextLabel={commit.isPending ? t('creation.saving') : t('creation.save')}
      blockedReason={blocked}
      busy={commit.isPending}
      onNext={save}
    >
      {preview && cls.data && race.data ? (
        <ReviewSummary
          sheet={preview.sheet}
          data={{
            name: draft.name,
            raceName: draft.subraceRef ? refLabel(draft.subraceRef) : race.data.name,
            className: cls.data.name,
            subclassName: draft.subclassRef ? refLabel(draft.subclassRef) : undefined,
            items: preview.items.map((i) =>
              i.count > 1 ? `${refLabel(i.ref)} x${i.count}` : refLabel(i.ref),
            ),
            spells: [...draft.cantrips, ...draft.spells].map(refLabel),
          }}
        />
      ) : null}

      {issues.length > 1 ? (
        <Card>
          <View style={{ gap: 4 }}>
            {issues.map((i, n) => (
              <Text key={n} variant="label" tone="danger">
                {i.message}
              </Text>
            ))}
          </View>
        </Card>
      ) : null}

      {commit.error ? (
        <Text tone="danger" accessibilityLiveRegion="polite">
          {commit.error.message}
        </Text>
      ) : null}
    </WizardStep>
  );
}
