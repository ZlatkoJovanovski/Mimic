import { SectionHeader } from '@/components/ui/SectionHeader';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { HOMEBREW_KINDS } from '@/domain/enums';
import { LabeledInput } from '@/features/creation/components/LabeledInput';
import { useHomebrewList } from '@/features/homebrew/hooks/use-homebrew';
import { useT } from '@/i18n';

export default function HomebrewHome() {
  const t = useT();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const list = useHomebrewList({ query: query.trim() || undefined });
  const entries = list.data ?? [];

  return (
    <Screen>
      <Text variant="label" tone="muted">
        {t('homebrew.intro')}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {HOMEBREW_KINDS.map((kind) => (
          <Button
            key={kind}
            label={t(`homebrew.new.${kind}`)}
            variant="secondary"
            onPress={() => router.push(`/more/homebrew/${kind}/new` as Href)}
          />
        ))}
      </View>
      <LabeledInput label={t('homebrew.search')} value={query} onChangeText={setQuery} />
      {entries.length === 0 ? (
        <EmptyState
          icon={
            query
              ? { ios: 'magnifyingglass', android: 'search_off' }
              : { ios: 'hammer.fill', android: 'construction' }
          }
          title={query ? t('homebrew.noResults') : t('homebrew.emptyTitle')}
          message={query ? '' : t('homebrew.emptyMessage')}
        />
      ) : (
        HOMEBREW_KINDS.map((kind) => {
          const mine = entries.filter((e) => e.kind === kind);
          if (mine.length === 0) return null;
          return (
            <View key={kind} style={{ gap: 8 }}>
              <SectionHeader>{t(`homebrew.kinds.${kind}`)}</SectionHeader>
              {mine.map((e) => (
                <Button
                  key={e.id}
                  label={e.name}
                  accessibilityLabel={t('homebrew.open', { name: e.name })}
                  variant="secondary"
                  onPress={() => router.push(`/more/homebrew/${kind}/${e.id}` as Href)}
                />
              ))}
            </View>
          );
        })
      )}
    </Screen>
  );
}
