import { useRouter, type Href } from 'expo-router';
import { useReducer, type ReactNode } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Chip } from '@/components/ui/Chip';
import { useRefreshControl } from '@/components/ui/use-refresh-control';
import { EmptyState } from '@/components/ui/EmptyState';
import { ListItem } from '@/components/ui/ListItem';
import { useT } from '@/i18n';
import { sourceLabel, SRD_SOURCE_KEY } from '@/features/settings/legal';
import { refLabel } from '@/lib/ref-label';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

import {
  CR_RANGES,
  MAGIC_RARITIES,
  MONSTER_TYPES,
  initialMonsterFilters,
  initialSimpleFilters,
  initialSpellFilters,
  monsterFilterReducer,
  simpleFilterReducer,
  spellFilterReducer,
} from '../filters';
import { crLabel, equipmentBrief, formatCp, spellSubtitle } from '../format';
import {
  useEquipmentCategories,
  useEquipmentList,
  useMagicItemList,
  useMonsterList,
  useSimpleList,
  useSpellList,
} from '../hooks/use-entities';
import { useClasses } from '../hooks/use-srd';
import { hrefForEntity, type CompendiumKind } from '../kinds';
import { FilterRow } from './FilterRow';
import { SearchBar } from './SearchBar';

const SCHOOLS = [
  'abjuration',
  'conjuration',
  'divination',
  'enchantment',
  'evocation',
  'illusion',
  'necromancy',
  'transmutation',
];

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.surface },
    header: { gap: t.space.md, paddingVertical: t.space.md },
    bar: { paddingHorizontal: t.space.lg },
    toggles: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: t.space.sm,
      paddingHorizontal: t.space.lg,
    },
    footer: { padding: t.space.lg },
  });

interface Row {
  key: string;
  title: string;
  subtitle?: string;
  href: string;
}

/** Shared shell: filter header on top of a virtualised, lazily paged list. */
function ListShell({
  header,
  rows,
  loading,
  hasMore,
  onEnd,
  onReset,
}: {
  header: ReactNode;
  rows: Row[];
  loading: boolean;
  hasMore: boolean;
  onEnd: () => void;
  onReset?: () => void;
}) {
  const t = useT();
  const router = useRouter();
  const styles = useStyles(makeStyles);
  const refreshControl = useRefreshControl();
  return (
    <SafeAreaView style={styles.safe} edges={['left', 'right']}>
      <FlatList
        refreshControl={refreshControl}
        data={rows}
        keyExtractor={(r) => r.key}
        keyboardShouldPersistTaps="handled"
        onEndReached={() => hasMore && onEnd()}
        onEndReachedThreshold={0.5}
        ListHeaderComponent={<View style={styles.header}>{header}</View>}
        renderItem={({ item }) => (
          <ListItem
            title={item.title}
            subtitle={item.subtitle}
            onPress={() => router.push(item.href as Href)}
          />
        )}
        ListEmptyComponent={
          loading ? (
            <View style={styles.footer}>
              <ActivityIndicator />
            </View>
          ) : (
            <EmptyState
              title={t('compendium.noResults')}
              message={t('compendium.empty')}
              actionLabel={onReset ? t('compendium.filters.reset') : undefined}
              onAction={onReset}
            />
          )
        }
        ListFooterComponent={hasMore ? <ActivityIndicator style={styles.footer} /> : undefined}
      />
    </SafeAreaView>
  );
}

function Toggles({ children }: { children: ReactNode }) {
  const styles = useStyles(makeStyles);
  return <View style={styles.toggles}>{children}</View>;
}

const flat = <T,>(data: { pages: { rows: T[] }[] } | undefined): T[] =>
  data?.pages.flatMap((p) => p.rows) ?? [];

const withSource = (base: string | undefined, source: string) =>
  [base, source !== SRD_SOURCE_KEY ? sourceLabel(source) : undefined].filter(Boolean).join(' · ');

// --- Spells --------------------------------------------------------------------------------

export function SpellList() {
  const t = useT();
  const [state, dispatch] = useReducer(spellFilterReducer, initialSpellFilters);
  const query = useDebouncedValue(state.query, 150);
  const classes = useClasses();
  const q = useSpellList({ ...state, query });
  const rows = flat(q.data).map((s) => ({
    key: s.index,
    title: s.name,
    subtitle: withSource(spellSubtitle(s), s.source),
    href: hrefForEntity('spells', s.index),
  }));
  return (
    <ListShell
      rows={rows}
      loading={q.isPending}
      hasMore={!!q.hasNextPage}
      onEnd={() => void q.fetchNextPage()}
      onReset={() => dispatch({ type: 'reset' })}
      header={
        <>
          <View style={{ paddingHorizontal: 16 }}>
            <SearchBar
              value={state.query}
              onChangeText={(value) => dispatch({ type: 'query', value })}
              placeholder={t('compendium.searchInList')}
            />
          </View>
          <FilterRow
            label={t('compendium.filters.class')}
            options={(classes.data ?? []).map((c) => ({ value: c.index, label: c.name }))}
            selected={state.classIndex}
            onSelect={(value) => dispatch({ type: 'class', value })}
          />
          <FilterRow
            label={t('compendium.filters.level')}
            options={Array.from({ length: 10 }, (_, i) => ({
              value: i,
              label: i === 0 ? t('compendium.filters.cantrip') : String(i),
            }))}
            selected={state.level}
            onSelect={(value) => dispatch({ type: 'level', value })}
          />
          <FilterRow
            label={t('compendium.filters.school')}
            options={SCHOOLS.map((s) => ({ value: s, label: refLabel(s) }))}
            selected={state.school}
            onSelect={(value) => dispatch({ type: 'school', value })}
          />
          <Toggles>
            <Chip
              label={t('compendium.filters.concentration')}
              selected={state.concentration}
              onPress={() => dispatch({ type: 'toggle', key: 'concentration' })}
            />
            <Chip
              label={t('compendium.filters.ritual')}
              selected={state.ritual}
              onPress={() => dispatch({ type: 'toggle', key: 'ritual' })}
            />
            <Chip
              label={t('compendium.filters.srdOnly')}
              selected={state.srdOnly}
              onPress={() => dispatch({ type: 'toggle', key: 'srdOnly' })}
            />
          </Toggles>
        </>
      }
    />
  );
}

// --- Monsters ------------------------------------------------------------------------------

export function MonsterList() {
  const t = useT();
  const [state, dispatch] = useReducer(monsterFilterReducer, initialMonsterFilters);
  const query = useDebouncedValue(state.query, 150);
  const q = useMonsterList({ ...state, query });
  const rows = flat(q.data).map((m) => ({
    key: m.index,
    title: m.name,
    subtitle: withSource(
      `CR ${crLabel(m.cr)} · ${[m.size, m.type].filter(Boolean).join(' ')}`,
      m.source,
    ),
    href: hrefForEntity('monsters', m.index),
  }));
  return (
    <ListShell
      rows={rows}
      loading={q.isPending}
      hasMore={!!q.hasNextPage}
      onEnd={() => void q.fetchNextPage()}
      onReset={() => dispatch({ type: 'reset' })}
      header={
        <>
          <View style={{ paddingHorizontal: 16 }}>
            <SearchBar
              value={state.query}
              onChangeText={(value) => dispatch({ type: 'query', value })}
              placeholder={t('compendium.searchInList')}
            />
          </View>
          <FilterRow
            label={t('compendium.filters.challenge')}
            options={CR_RANGES.map((r) => ({
              value: r.id,
              label: r.id === 'low' ? '≤ 1/2' : r.id,
            }))}
            selected={state.cr}
            onSelect={(value) => dispatch({ type: 'cr', value })}
          />
          <FilterRow
            label={t('compendium.filters.type')}
            options={MONSTER_TYPES.map((m) => ({ value: m, label: refLabel(m) }))}
            selected={state.type}
            onSelect={(value) => dispatch({ type: 'monsterType', value })}
          />
          <Toggles>
            <Chip
              label={t('compendium.filters.srdOnly')}
              selected={state.srdOnly}
              onPress={() => dispatch({ type: 'toggle', key: 'srdOnly' })}
            />
          </Toggles>
        </>
      }
    />
  );
}

// --- Equipment and magic items -------------------------------------------------------------

export function EquipmentList() {
  const t = useT();
  const [state, dispatch] = useReducer(simpleFilterReducer, initialSimpleFilters);
  const query = useDebouncedValue(state.query, 150);
  const categories = useEquipmentCategories();
  const q = useEquipmentList({ ...state, query });
  const rows = flat(q.data).map((e) => ({
    key: e.index,
    title: e.name,
    subtitle: [refLabel(e.category), formatCp(e.costCp), equipmentBrief(e)]
      .filter(Boolean)
      .join(' · '),
    href: hrefForEntity('equipment', e.index),
  }));
  const main = ['weapon', 'armor', 'adventuring-gear', 'tools', 'mounts-and-vehicles'];
  return (
    <ListShell
      rows={rows}
      loading={q.isPending}
      hasMore={!!q.hasNextPage}
      onEnd={() => void q.fetchNextPage()}
      onReset={() => dispatch({ type: 'reset' })}
      header={
        <>
          <View style={{ paddingHorizontal: 16 }}>
            <SearchBar
              value={state.query}
              onChangeText={(value) => dispatch({ type: 'query', value })}
              placeholder={t('compendium.searchInList')}
            />
          </View>
          <FilterRow
            label={t('compendium.filters.category')}
            options={(categories.data ?? [])
              .filter((c) => main.includes(c.index))
              .map((c) => ({ value: c.index, label: c.name }))}
            selected={state.option}
            onSelect={(value) => dispatch({ type: 'option', value })}
          />
        </>
      }
    />
  );
}

export function MagicItemList() {
  const t = useT();
  const [state, dispatch] = useReducer(simpleFilterReducer, initialSimpleFilters);
  const query = useDebouncedValue(state.query, 150);
  const q = useMagicItemList({ ...state, query });
  const rows = flat(q.data).map((m) => ({
    key: m.index,
    title: m.name,
    subtitle: withSource(
      [
        m.rarity ? refLabel(m.rarity) : undefined,
        m.requiresAttunement ? t('compendium.attunement') : undefined,
      ]
        .filter(Boolean)
        .join(' · '),
      m.source,
    ),
    href: hrefForEntity('magic-items', m.index),
  }));
  return (
    <ListShell
      rows={rows}
      loading={q.isPending}
      hasMore={!!q.hasNextPage}
      onEnd={() => void q.fetchNextPage()}
      onReset={() => dispatch({ type: 'reset' })}
      header={
        <>
          <View style={{ paddingHorizontal: 16 }}>
            <SearchBar
              value={state.query}
              onChangeText={(value) => dispatch({ type: 'query', value })}
              placeholder={t('compendium.searchInList')}
            />
          </View>
          <FilterRow
            label={t('compendium.filters.rarity')}
            options={MAGIC_RARITIES.map((r) => ({ value: r, label: refLabel(r) }))}
            selected={state.option}
            onSelect={(value) => dispatch({ type: 'option', value })}
          />
          <Toggles>
            <Chip
              label={t('compendium.filters.srdOnly')}
              selected={state.srdOnly}
              onPress={() => dispatch({ type: 'toggle', key: 'srdOnly' })}
            />
          </Toggles>
        </>
      }
    />
  );
}

// --- Small lists ---------------------------------------------------------------------------

export function SimpleKindList({
  kind,
}: {
  kind: Extract<
    CompendiumKind,
    'classes' | 'races' | 'conditions' | 'rules' | 'feats' | 'features'
  >;
}) {
  const q = useSimpleList(kind);
  const rows = (q.data ?? []).map((r) => ({
    key: r.index,
    title: r.name,
    subtitle: r.subtitle,
    href: hrefForEntity(kind, r.index),
  }));
  return (
    <ListShell rows={rows} loading={q.isPending} hasMore={false} onEnd={() => {}} header={null} />
  );
}
