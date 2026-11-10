import { useQuery } from '@tanstack/react-query';
import { StyleSheet, View } from 'react-native';

import { Markdown } from '@/components/ui/Markdown';
import { Text } from '@/components/ui/Text';
import { getSrdDb } from '@/db/srd/client';
import type { SrdClass } from '@/db/srd/repos/classes';
import { listSubclasses } from '@/db/srd/repos/classes';
import { listFeatures } from '@/db/srd/repos/features';
import type { Race, Trait } from '@/db/srd/repos/races';
import { useT } from '@/i18n';
import { refLabel } from '@/lib/ref-label';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

import { Facts } from './Facts';
import { ordinal } from '../format';

const makeStyles = (t: Theme) =>
  StyleSheet.create({ wrap: { gap: t.space.lg }, entry: { gap: 2 } });

export function ClassDetail({ cls }: { cls: SrdClass }) {
  const t = useT();
  const styles = useStyles(makeStyles);
  const { data } = useQuery({
    queryKey: ['srd', 'class-features', cls.index],
    queryFn: () => ({
      features: listFeatures(getSrdDb(), { classIndex: cls.index, subclassIndex: null }),
      subclasses: listSubclasses(getSrdDb(), cls.index),
    }),
    staleTime: Infinity,
  });
  const equipment = cls.startingEquipment as { fixed: { ref: string; count: number }[] } | null;

  return (
    <View style={styles.wrap}>
      <Text variant="title" accessibilityRole="header">
        {cls.name}
      </Text>
      <Facts
        facts={[
          { label: t('compendium.hitDie'), value: `d${cls.hitDie}` },
          {
            label: t('compendium.savingThrows'),
            value: cls.savingThrows.map((s) => s.toUpperCase()).join(', '),
          },
          {
            label: t('compendium.proficiencies'),
            value: cls.proficiencyIndexes.map(refLabel).join(', '),
          },
          {
            label: t('compendium.spellcasting'),
            value: cls.spellcastingAbility?.toUpperCase() ?? '',
          },
          {
            label: t('compendium.subclasses'),
            value: (data?.subclasses ?? []).map((s) => s.name).join(', '),
          },
          {
            label: t('compendium.startingGear'),
            value: (equipment?.fixed ?? [])
              .map((e) => `${e.count > 1 ? `${e.count} x ` : ''}${refLabel(e.ref)}`)
              .join(', '),
          },
        ]}
      />
      <Text variant="title" accessibilityRole="header">
        {t('compendium.classFeatures')}
      </Text>
      {(data?.features ?? []).map((f) => (
        <View key={f.index} style={styles.entry}>
          <Text variant="label">
            {f.level ? `${ordinal(f.level)}: ` : ''}
            {f.name}
          </Text>
          <Markdown>{f.desc}</Markdown>
        </View>
      ))}
    </View>
  );
}

export function RaceDetail({ race, traits }: { race: Race; traits: Trait[] }) {
  const t = useT();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.wrap}>
      <Text variant="title" accessibilityRole="header">
        {race.name}
      </Text>
      <Facts
        facts={[
          { label: t('compendium.size'), value: race.size },
          { label: t('compendium.speed'), value: `${race.speed} ft.` },
          {
            label: t('compendium.abilityBonuses'),
            value: race.abilityBonuses
              .map((b) => `${b.ability.toUpperCase()} +${b.bonus}`)
              .join(', '),
          },
        ]}
      />
      {traits.map((tr) => (
        <View key={tr.index} style={styles.entry}>
          <Text variant="label">{tr.name}</Text>
          <Markdown>{tr.desc}</Markdown>
        </View>
      ))}
    </View>
  );
}
