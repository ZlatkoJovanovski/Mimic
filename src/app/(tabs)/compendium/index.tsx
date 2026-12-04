import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Tile } from '@/components/ui/Tile';
import { useRefreshControl } from '@/components/ui/use-refresh-control';
import { EmptyState } from '@/components/ui/EmptyState';
import { AttributionFooter } from '@/features/compendium/components/AttributionFooter';
import { CategoryGrid } from '@/features/compendium/components/CategoryGrid';
import { ResultRow } from '@/features/compendium/components/ResultRow';
import { SearchBar } from '@/features/compendium/components/SearchBar';
import { buildFtsQuery } from '@/features/compendium/fts-query';
import { useSearch } from '@/features/compendium/hooks/use-search';
import { hrefForHit } from '@/features/compendium/kinds';
import { useT } from '@/i18n';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.surface },
    bar: { padding: t.space.lg },
    categories: { paddingHorizontal: t.space.lg, gap: t.space.lg, paddingBottom: t.space.xxl },
  });

export default function Compendium() {
  const t = useT();
  const router = useRouter();
  const styles = useStyles(makeStyles);
  const refreshControl = useRefreshControl();
  const [text, setText] = useState('');
  const query = useDebouncedValue(text, 150);
  const searching = buildFtsQuery(text) !== null;
  const { data, isFetching } = useSearch(query);

  return (
    <SafeAreaView style={styles.safe} edges={['left', 'right']}>
      <View style={styles.bar}>
        <SearchBar value={text} onChangeText={setText} />
      </View>

      {searching ? (
        <FlatList
          refreshControl={refreshControl}
          data={data ?? []}
          keyExtractor={(h) => `${h.source}:${h.kind}:${h.ref}`}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <ResultRow
              hit={item}
              onPress={() => {
                const href = hrefForHit(item);
                if (href) router.push(href as Href);
              }}
            />
          )}
          ListEmptyComponent={
            isFetching ? undefined : (
              <EmptyState
                title={t('compendium.noResults')}
                message={t('compendium.noResultsMessage')}
              />
            )
          }
        />
      ) : (
        <FlatList
          refreshControl={refreshControl}
          data={[]}
          renderItem={() => null}
          ListHeaderComponent={
            <View style={styles.categories}>
              <Tile
                title={t('oracle.entryTitle')}
                subtitle={t('oracle.entryHint')}
                icon={{ ios: 'questionmark.bubble.fill', android: 'live_help' }}
                onPress={() => router.push('/compendium/ask' as Href)}
              />
              <CategoryGrid onSelect={(kind) => router.push(`/compendium/${kind}` as Href)} />
              <AttributionFooter onPress={() => router.push('/more/licenses' as Href)} />
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}
