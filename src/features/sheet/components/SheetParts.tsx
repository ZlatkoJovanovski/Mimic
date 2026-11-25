import { Pressable, StyleSheet, View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { ABILITY_KEYS } from '@/domain/enums';
import { formatModifier } from '@/features/compendium/format';
import { useT } from '@/i18n';
import type { DerivedSheet } from '@/rules/character/types';
import { abilityName, skillName } from '@/i18n/names';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

import type { BreakdownTarget } from './BreakdownSheet';
import { StatPill } from './StatPill';

type Open = (target: BreakdownTarget) => void;

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    pills: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm },
    ability: {
      width: '31.5%',
      minHeight: 104,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 2,
      borderRadius: t.radius.lg,
      borderWidth: t.scheme === 'dark' ? 1 : 0,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surfaceAlt,
      ...t.elevation.card,
    },
    scorePill: {
      minWidth: 40,
      paddingHorizontal: t.space.sm,
      paddingVertical: 2,
      alignItems: 'center',
      borderRadius: t.radius.pill,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.md,
      minHeight: t.minTouch,
      paddingVertical: t.space.xs,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: t.colors.border,
    },
    rowMain: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.md,
      minHeight: t.minTouch,
    },
    rollButton: {
      minWidth: t.minTouch,
      minHeight: t.minTouch,
      alignItems: 'center',
      justifyContent: 'center',
    },
    mark: { width: 20, textAlign: 'center' },
    rowName: { flex: 1 },
    pressed: { backgroundColor: t.colors.surfaceAlt },
  });

/** The headline numbers: HP, AC, speed, initiative, proficiency bonus, passive perception. */
export function SheetHeader({ sheet, open }: { sheet: DerivedSheet; open: Open }) {
  const t = useT();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.pills}>
      <StatPill
        label={t('sheet.hp')}
        value={`${sheet.hp.current}/${sheet.hp.max.value}`}
        accessibilityLabel={t('sheet.hpOfMax', {
          current: sheet.hp.current,
          max: sheet.hp.max.value,
        })}
        onPress={() => open({ title: t('sheet.hpMax'), value: sheet.hp.max })}
      />
      <StatPill
        label={t('sheet.ac')}
        value={String(sheet.armorClass.value)}
        onPress={() => open({ title: t('sheet.armorClass'), value: sheet.armorClass })}
      />
      <StatPill
        label={t('sheet.speed')}
        value={`${sheet.speed.value} ft`}
        onPress={() => open({ title: t('sheet.speed'), value: sheet.speed, unit: 'ft' })}
      />
      <StatPill
        label={t('sheet.initiative')}
        value={formatModifier(sheet.initiative.value)}
        onPress={() =>
          open({ title: t('sheet.initiative'), value: sheet.initiative, signed: true })
        }
      />
      <StatPill
        label={t('sheet.proficiency')}
        value={formatModifier(sheet.proficiencyBonus.value)}
        onPress={() =>
          open({ title: t('sheet.proficiencyBonus'), value: sheet.proficiencyBonus, signed: true })
        }
      />
      <StatPill
        label={t('sheet.passivePerception')}
        value={String(sheet.passivePerception)}
        onPress={() =>
          open({
            title: t('sheet.passivePerception'),
            value: {
              value: sheet.passivePerception,
              breakdown: [
                { label: t('sheet.ten'), value: 10 },
                ...sheet.skills.perception!.breakdown,
              ],
            },
          })
        }
      />
    </View>
  );
}

/** Warnings about what the character wears: no proficiency, or armor that hampers Stealth. */
export function ArmorNotice({ sheet }: { sheet: DerivedSheet }) {
  const t = useT();
  const { notProficient, stealthDisadvantage } = sheet.armorPenalties;
  if (notProficient.length === 0 && !stealthDisadvantage) return null;
  return (
    <Card>
      {notProficient.length > 0 ? (
        <Text tone="danger" accessibilityRole="alert">
          {t('sheet.armor.notProficient', { names: notProficient.join(', ') })}
        </Text>
      ) : null}
      {stealthDisadvantage ? <Text tone="muted">{t('sheet.armor.stealth')}</Text> : null}
    </Card>
  );
}

/** Six ability cards: modifier large, score small. */
export function AbilityGrid({
  sheet,
  open,
  onRoll,
}: {
  sheet: DerivedSheet;
  open: Open;
  onRoll?: (label: string, bonus: number, disadvantage?: boolean) => void;
}) {
  const styles = useStyles(makeStyles);
  const t = useT();
  return (
    <View style={styles.grid}>
      {ABILITY_KEYS.map((a) => {
        const ab = sheet.abilities[a];
        return (
          <Pressable
            key={a}
            accessibilityRole="button"
            accessibilityLabel={t('a11y.abilityScore', {
              name: abilityName(a),
              score: ab.score.value,
              modifier: formatModifier(ab.modifier),
            })}
            onPress={() =>
              open({
                title: t('a11y.abilityScoreTitle', { name: abilityName(a) }),
                value: ab.score,
              })
            }
            onLongPress={
              onRoll
                ? () => onRoll(abilityName(a), ab.check.value, ab.disadvantage === true)
                : undefined
            }
            accessibilityActions={
              onRoll
                ? [{ name: 'roll', label: t('dice.rollCheck', { name: abilityName(a) }) }]
                : undefined
            }
            onAccessibilityAction={(e) => {
              if (e.nativeEvent.actionName === 'roll' && onRoll)
                onRoll(abilityName(a), ab.check.value, ab.disadvantage === true);
            }}
            style={({ pressed }) => [styles.ability, pressed && styles.pressed]}
          >
            {/* Three cards per row: cap the growth so the numbers stay inside the cards. */}
            <Text
              variant="label"
              tone="primary"
              maxFontSizeMultiplier={1.5}
              style={{ letterSpacing: 1.2 }}
            >
              {a.toUpperCase()}
            </Text>
            <Text variant="display" maxFontSizeMultiplier={1.5}>
              {formatModifier(ab.modifier)}
            </Text>
            <View style={styles.scorePill}>
              <Text variant="label" maxFontSizeMultiplier={1.5}>
                {ab.score.value}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const MARK = { none: '○', proficient: '●', expertise: '◉' } as const;

/** Roll a d20 with this bonus. Sits beside the row's own "show breakdown" button. */
export function RollButton({ label, onPress }: { label: string; onPress: () => void }) {
  const styles = useStyles(makeStyles);
  const t = useT();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('dice.rollCheck', { name: label })}
      onPress={onPress}
      style={({ pressed }) => [styles.rollButton, pressed && styles.pressed]}
    >
      <Text variant="label" tone="primary">
        d20
      </Text>
    </Pressable>
  );
}

/** Saving throws with proficiency marks. */
export function SavesList({
  sheet,
  open,
  onRoll,
}: {
  sheet: DerivedSheet;
  open: Open;
  onRoll?: (label: string, bonus: number, disadvantage?: boolean) => void;
}) {
  const styles = useStyles(makeStyles);
  const t = useT();
  return (
    <View>
      {ABILITY_KEYS.map((a) => {
        const s = sheet.saves[a];
        const name = `${abilityName(a)} ${t('sheet.save')}`;
        return (
          <View key={a} style={styles.row}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t(
                s.proficient ? 'a11y.savingThrowProficient' : 'a11y.savingThrow',
                {
                  name: abilityName(a),
                  value: formatModifier(s.value),
                },
              )}
              onPress={() => open({ title: name, value: s, signed: true })}
              style={({ pressed }) => [styles.rowMain, pressed && styles.pressed]}
            >
              <Text style={styles.mark} accessibilityElementsHidden>
                {s.proficient ? MARK.proficient : MARK.none}
              </Text>
              <Text style={styles.rowName}>{abilityName(a)}</Text>
              <Text>{formatModifier(s.value)}</Text>
            </Pressable>
            {onRoll ? (
              <RollButton
                label={name}
                onPress={() => onRoll(name, s.value, s.disadvantage === true)}
              />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

/** All 18 skills with their ability, proficiency mark and bonus. */
export function SkillsList({
  sheet,
  open,
  onRoll,
}: {
  sheet: DerivedSheet;
  open: Open;
  onRoll?: (label: string, bonus: number, disadvantage?: boolean) => void;
}) {
  const styles = useStyles(makeStyles);
  const t = useT();
  return (
    <View>
      {Object.entries(sheet.skills)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, s]) => (
          <View key={key} style={styles.row}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                s.level === 'none'
                  ? t('a11y.skill', { name: skillName(key), value: formatModifier(s.value) })
                  : t('a11y.skillLevel', {
                      name: skillName(key),
                      value: formatModifier(s.value),
                      level: t(`proficiency.${s.level}`),
                    })
              }
              onPress={() => open({ title: skillName(key), value: s, signed: true })}
              style={({ pressed }) => [styles.rowMain, pressed && styles.pressed]}
            >
              <Text style={styles.mark} accessibilityElementsHidden>
                {MARK[s.level]}
              </Text>
              <View style={styles.rowName}>
                <Text>{skillName(key)}</Text>
                <Text variant="label" tone="muted">
                  {s.ability.toUpperCase()} · {t('sheet.passive', { value: s.passive })}
                </Text>
                {s.disadvantage ? (
                  <Text variant="label" tone="danger">
                    {t('sheet.armor.disadvantage')}
                  </Text>
                ) : null}
              </View>
              <Text>{formatModifier(s.value)}</Text>
            </Pressable>
            {onRoll ? (
              <RollButton
                label={skillName(key)}
                onPress={() => onRoll(skillName(key), s.value, s.disadvantage === true)}
              />
            ) : null}
          </View>
        ))}
    </View>
  );
}
