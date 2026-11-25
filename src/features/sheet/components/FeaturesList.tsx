import { SectionHeader } from '@/components/ui/SectionHeader';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Markdown } from '@/components/ui/Markdown';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { refLabel } from '@/lib/ref-label';
import type { DerivedSheet } from '@/rules/character/types';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

import type { FeatureItem } from '../hooks/use-feature-details';

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    row: {
      minHeight: t.minTouch,
      paddingVertical: t.space.sm,
      gap: t.space.xs,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: t.colors.border,
    },
    head: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: t.space.md,
    },
    body: { paddingBottom: t.space.sm },
  });

function FeatureRow({ item, applied }: { item: FeatureItem; applied: boolean }) {
  const t = useT();
  const styles = useStyles(makeStyles);
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={item.name}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((o) => !o)}
        style={styles.head}
      >
        <View style={{ flex: 1 }}>
          <Text>{item.name}</Text>
          {item.level ? (
            <Text variant="label" tone="muted">
              {t('features.gained', { level: item.level })}
              {applied ? ` · ${t('features.automatic')}` : ''}
            </Text>
          ) : applied ? (
            <Text variant="label" tone="muted">
              {t('features.automatic')}
            </Text>
          ) : null}
        </View>
        <Text tone="muted">{open ? '−' : '+'}</Text>
      </Pressable>
      {open ? (
        <View style={styles.body}>
          <Markdown>{item.desc}</Markdown>
        </View>
      ) : null}
    </View>
  );
}

/** Racial traits and class features. Features that change numbers on the sheet are marked. */
export function FeaturesList({
  traits,
  features,
  applied,
  homebrew = [],
}: {
  traits: FeatureItem[];
  features: FeatureItem[];
  /** Features the user made and gave to this character. */
  homebrew?: FeatureItem[];
  /** Indexes whose effect is already included in the sheet numbers. */
  applied: string[];
}) {
  const t = useT();
  const sorted = [...features].sort(
    (a, b) => (a.level ?? 0) - (b.level ?? 0) || a.name.localeCompare(b.name),
  );
  return (
    <View style={{ gap: 16 }}>
      {traits.length > 0 ? (
        <View>
          <SectionHeader>{t('features.traits')}</SectionHeader>
          {traits.map((i) => (
            <FeatureRow key={i.index} item={i} applied={applied.includes(i.index)} />
          ))}
        </View>
      ) : null}
      {homebrew.length > 0 ? (
        <View>
          <SectionHeader>{t('features.homebrew')}</SectionHeader>
          {homebrew.map((i) => (
            <FeatureRow key={i.index} item={i} applied />
          ))}
        </View>
      ) : null}
      {sorted.length > 0 ? (
        <View>
          <SectionHeader>{t('features.classFeatures')}</SectionHeader>
          {sorted.map((i) => (
            <FeatureRow key={i.index} item={i} applied={applied.includes(i.index)} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Armor, weapon, tool, instrument and language proficiencies as plain lists. */
export function ProficienciesList({
  proficiencies,
}: {
  proficiencies: DerivedSheet['proficiencies'];
}) {
  const t = useT();
  const rows: [string, string[]][] = [
    [t('features.armor'), proficiencies.armor],
    [t('features.weapons'), proficiencies.weapons],
    [t('features.tools'), proficiencies.tools],
    [t('features.instruments'), proficiencies.instruments],
    [t('features.languages'), proficiencies.languages],
  ];
  return (
    <View style={{ gap: 8 }}>
      {rows
        .filter(([, list]) => list.length > 0)
        .map(([title, list]) => (
          <View key={title}>
            <Text variant="label" tone="muted">
              {title}
            </Text>
            <Text variant="label">{list.map(refLabel).join(', ')}</Text>
          </View>
        ))}
    </View>
  );
}
