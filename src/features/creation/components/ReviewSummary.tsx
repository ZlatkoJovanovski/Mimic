import { SectionHeader } from '@/components/ui/SectionHeader';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { ABILITY_KEYS } from '@/domain/enums';
import { useT } from '@/i18n';
import { refLabel } from '@/lib/ref-label';
import type { DerivedSheet } from '@/rules/character/types';
import { abilityName, skillName } from '@/i18n/names';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

import { formatModifier } from '@/features/compendium/format';

export interface ReviewData {
  name: string;
  /** "Human" or "Hill Dwarf". */
  raceName: string;
  /** "Fighter". */
  className: string;
  subclassName?: string;
  items: string[];
  spells: string[];
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { gap: t.space.lg },
    stats: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.md },
    stat: { minWidth: 72, alignItems: 'center', gap: 2 },
    abilities: { flexDirection: 'row', justifyContent: 'space-between' },
    ability: { alignItems: 'center', minWidth: 48 },
    section: { gap: t.space.xs },
  });

function Stat({ label, value }: { label: string; value: string }) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label} ${value}`}>
      <Text variant="title">{value}</Text>
      <Text variant="label" tone="muted">
        {label}
      </Text>
    </View>
  );
}

/** Read-only summary of a character about to be created, built from the rules engine's output. */
export function ReviewSummary({ sheet, data }: { sheet: DerivedSheet; data: ReviewData }) {
  const t = useT();
  const styles = useStyles(makeStyles);
  const profSaves = ABILITY_KEYS.filter((a) => sheet.saves[a].proficient).map(
    (a) => `${abilityName(a)} ${formatModifier(sheet.saves[a].value)}`,
  );
  const profSkills = Object.entries(sheet.skills)
    .filter(([, s]) => s.level !== 'none')
    .map(([k, s]) => `${skillName(k)} ${formatModifier(s.value)}`);
  const p = sheet.proficiencies;

  return (
    <View style={styles.wrap}>
      <View>
        <SectionHeader>{data.name}</SectionHeader>
        <Text tone="muted">
          {[
            data.raceName,
            data.className,
            data.subclassName ? `(${data.subclassName})` : '',
            sheet.totalLevel,
          ]
            .filter(Boolean)
            .join(' ')}
        </Text>
      </View>

      <Card>
        <View style={styles.stats}>
          <Stat label={t('creation.review.hp')} value={String(sheet.hp.max.value)} />
          <Stat label={t('creation.review.ac')} value={String(sheet.armorClass.value)} />
          <Stat label={t('creation.review.speed')} value={`${sheet.speed.value} ft`} />
          <Stat
            label={t('creation.review.initiative')}
            value={formatModifier(sheet.initiative.value)}
          />
          <Stat
            label={t('creation.review.proficiency')}
            value={formatModifier(sheet.proficiencyBonus.value)}
          />
        </View>
      </Card>

      <Card>
        <View style={styles.abilities}>
          {ABILITY_KEYS.map((a) => (
            <View
              key={a}
              style={styles.ability}
              accessible
              accessibilityLabel={t('a11y.abilityScore', {
                name: abilityName(a),
                score: sheet.abilities[a].score.value,
                modifier: formatModifier(sheet.abilities[a].modifier),
              })}
            >
              <Text variant="label" tone="muted">
                {a.toUpperCase()}
              </Text>
              <Text variant="title">{sheet.abilities[a].score.value}</Text>
              <Text variant="label" tone="muted">
                {formatModifier(sheet.abilities[a].modifier)}
              </Text>
            </View>
          ))}
        </View>
      </Card>

      <Section title={t('creation.review.saves')} text={profSaves.join(', ')} />
      <Section title={t('creation.review.skills')} text={profSkills.join(', ')} />
      <Section
        title={t('creation.review.training')}
        text={[...p.armor, ...p.weapons, ...p.tools].map(refLabel).join(', ')}
      />
      <Section title={t('creation.review.languages')} text={p.languages.map(refLabel).join(', ')} />
      <Section title={t('creation.review.equipment')} text={data.items.join(', ')} />
      <Section title={t('creation.review.spells')} text={data.spells.join(', ')} />
    </View>
  );
}

function Section({ title, text }: { title: string; text: string }) {
  const styles = useStyles(makeStyles);
  if (!text) return null;
  return (
    <View style={styles.section}>
      <Text variant="label" tone="muted">
        {title}
      </Text>
      <Text variant="label">{text}</Text>
    </View>
  );
}
