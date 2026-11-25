import { SectionHeader } from '@/components/ui/SectionHeader';
import { StyleSheet, View } from 'react-native';

import { Markdown } from '@/components/ui/Markdown';
import { Text } from '@/components/ui/Text';
import type { Spell } from '@/db/srd/repos/spells';
import { useT } from '@/i18n';
import { refLabel } from '@/lib/ref-label';
import { sourceLabel, SRD_SOURCE_KEY } from '@/features/settings/legal';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

import { Badge, Facts } from './Facts';
import { spellSubtitle } from '../format';

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { gap: t.space.lg },
    badges: { flexDirection: 'row', gap: t.space.sm },
  });

export function SpellDetail({ spell }: { spell: Spell }) {
  const t = useT();
  const styles = useStyles(makeStyles);
  const components = (spell.components ?? []).join(', ');
  return (
    <View style={styles.wrap}>
      <View>
        <SectionHeader>{spell.name}</SectionHeader>
        <Text tone="muted">{spellSubtitle(spell)}</Text>
      </View>
      {spell.concentration || spell.ritual ? (
        <View style={styles.badges}>
          {spell.concentration ? <Badge label={t('compendium.concentration')} /> : null}
          {spell.ritual ? <Badge label={t('compendium.ritual')} /> : null}
        </View>
      ) : null}
      <Facts
        facts={[
          { label: t('compendium.castingTime'), value: spell.castingTime ?? '' },
          { label: t('compendium.range'), value: spell.range ?? '' },
          {
            label: t('compendium.components'),
            value: spell.material ? `${components} (${spell.material})` : components,
          },
          { label: t('compendium.duration'), value: spell.duration ?? '' },
          { label: t('compendium.classes'), value: spell.classIndexes.map(refLabel).join(', ') },
        ]}
      />
      <Markdown>{spell.desc}</Markdown>
      {spell.higherLevel ? (
        <View style={{ gap: 4 }}>
          <Text variant="label" tone="muted">
            {t('compendium.higherLevels')}
          </Text>
          <Markdown>{spell.higherLevel}</Markdown>
        </View>
      ) : null}
      {spell.source !== SRD_SOURCE_KEY ? (
        <Text variant="label" tone="muted">
          {t('compendium.sourceLine', { source: sourceLabel(spell.source) })}
        </Text>
      ) : null}
    </View>
  );
}
