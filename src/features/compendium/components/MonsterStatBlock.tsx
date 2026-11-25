import { SectionHeader } from '@/components/ui/SectionHeader';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { Markdown } from '@/components/ui/Markdown';
import { Text } from '@/components/ui/Text';
import type { Monster } from '@/db/srd/repos/monsters';
import { useT } from '@/i18n';
import { abilityName } from '@/i18n/names';
import { sourceLabel, SRD_SOURCE_KEY } from '@/features/settings/legal';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

import { Facts } from './Facts';
import { abilityLine, buildStatBlock, crLabel } from '../format';

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { gap: t.space.lg },
    abilities: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      padding: t.space.md,
      borderRadius: t.radius.lg,
      backgroundColor: t.colors.surfaceAlt,
      borderWidth: t.scheme === 'dark' ? 1 : 0,
      borderColor: t.colors.border,
      ...t.elevation.card,
    },
    ability: { alignItems: 'center', minWidth: 44 },
    entry: { gap: 2 },
  });

export function MonsterStatBlock({ monster }: { monster: Monster }) {
  const t = useT();
  const styles = useStyles(makeStyles);
  const block = useMemo(() => buildStatBlock(monster.data), [monster.data]);
  const speed = Object.entries(monster.speed ?? {})
    .map(([k, v]) => (k === 'walk' ? v : `${k} ${v}`))
    .join(', ');

  return (
    <View style={styles.wrap}>
      <View>
        <SectionHeader>{monster.name}</SectionHeader>
        <Text tone="muted">{[monster.size, monster.type].filter(Boolean).join(' ')}</Text>
      </View>

      <Facts
        facts={[
          {
            label: t('compendium.armorClass'),
            value: monster.ac === null ? '' : String(monster.ac),
          },
          {
            label: t('compendium.hitPoints'),
            value:
              monster.hp === null
                ? ''
                : `${monster.hp}${monster.hpDice ? ` (${monster.hpDice})` : ''}`,
          },
          { label: t('compendium.speed'), value: speed },
          {
            label: t('compendium.challenge'),
            value: `${crLabel(monster.cr)}${monster.xp ? ` (${monster.xp} XP)` : ''}`,
          },
        ]}
      />

      <View style={styles.abilities} accessibilityRole="summary">
        {abilityLine(monster.stats).map((a) => (
          <View
            key={a.key}
            style={styles.ability}
            accessible
            accessibilityLabel={t('a11y.abilityScore', {
              name: abilityName(a.key),
              score: a.score,
              modifier: a.modifier,
            })}
          >
            <Text variant="label" tone="muted">
              {a.key.toUpperCase()}
            </Text>
            <Text variant="label">{a.score}</Text>
            <Text variant="label" tone="muted">
              {a.modifier}
            </Text>
          </View>
        ))}
      </View>

      <Facts facts={block.properties} />

      {block.sections.map((s) => (
        <View key={s.title} style={{ gap: 8 }}>
          <SectionHeader>{s.title}</SectionHeader>
          {s.entries.map((e, i) => (
            <View key={`${e.name}-${i}`} style={styles.entry}>
              {e.name ? <Text variant="label">{e.name}</Text> : null}
              <Markdown>{e.desc}</Markdown>
            </View>
          ))}
        </View>
      ))}

      {monster.source !== SRD_SOURCE_KEY ? (
        <Text variant="label" tone="muted">
          {t('compendium.sourceLine', { source: sourceLabel(monster.source) })}
        </Text>
      ) : null}
    </View>
  );
}
