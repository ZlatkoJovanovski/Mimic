import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { EmptyState } from '@/components/ui/EmptyState';
import { Screen } from '@/components/ui/Screen';
import { ScreenSkeleton } from '@/components/ui/Skeleton';
import { HOMEBREW_KINDS } from '@/domain/enums';
import type { HomebrewKind } from '@/domain/homebrew';
import { HomebrewEditor } from '@/features/homebrew/components/HomebrewEditor';
import { emptyForm, formFromEntry } from '@/features/homebrew/forms';
import { useHomebrew, useHomebrewActions } from '@/features/homebrew/hooks/use-homebrew';
import { useT } from '@/i18n';

export default function HomebrewScreen() {
  const t = useT();
  const router = useRouter();
  const params = useLocalSearchParams<{ kind: string; id: string }>();
  const kind = params.kind as HomebrewKind;
  const isNew = params.id === 'new';
  const { data, isPending } = useHomebrew(isNew ? undefined : decodeURIComponent(params.id ?? ''));
  const { create, update, remove } = useHomebrewActions();

  if (!(HOMEBREW_KINDS as readonly string[]).includes(kind)) {
    return (
      <Screen>
        <EmptyState title={t('homebrew.notFound')} message="" />
      </Screen>
    );
  }
  if (!isNew && isPending) return <ScreenSkeleton />;
  if (!isNew && (!data || data.kind !== kind)) {
    return (
      <Screen>
        <EmptyState title={t('homebrew.notFound')} message={t('homebrew.notFoundMessage')} />
      </Screen>
    );
  }

  const error = (create.error ?? update.error)?.message ?? null;
  return (
    <>
      <Stack.Screen
        options={{ title: isNew ? t(`homebrew.new.${kind}`) : (data?.name ?? t('homebrew.title')) }}
      />
      <Screen>
        <HomebrewEditor
          initial={data ? formFromEntry(data) : emptyForm(kind)}
          existing={!isNew}
          saving={create.isPending || update.isPending}
          error={error}
          onSave={(input) =>
            isNew
              ? create.mutate(input, { onSuccess: () => router.back() })
              : update.mutate(
                  { id: data!.id, name: input.name, data: input.data as Record<string, unknown> },
                  { onSuccess: () => router.back() },
                )
          }
          onDelete={() => data && remove.mutate(data.id, { onSuccess: () => router.back() })}
        />
      </Screen>
    </>
  );
}
