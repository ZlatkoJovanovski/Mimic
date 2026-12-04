import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { Stepper } from '@/components/ui/Stepper';
import { Text } from '@/components/ui/Text';
import { formatModifier } from '@/features/compendium/format';
import { useT } from '@/i18n';
import type { DerivedAttack } from '@/rules/attacks';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    attack: { gap: t.space.xs },
    row: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: t.space.md,
    },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm },
  });

/** Total damage text such as "1d8 + 5 slashing". */
export function damageText(
  a: Pick<DerivedAttack, 'damageDice' | 'damageBonus' | 'damageType'> &
    Partial<Pick<DerivedAttack, 'damageBonusDice' | 'versatileDice' | 'twoHanded'>>,
  twoHanded = false,
): string {
  const two = twoHanded && a.versatileDice && a.twoHanded ? a.twoHanded : null;
  const bonus = (two ?? a).damageBonus.value;
  const flat = bonus === 0 ? '' : bonus > 0 ? ` + ${bonus}` : ` − ${Math.abs(bonus)}`;
  const extra = ((two ?? a).damageBonusDice ?? []).map((d) => ` + ${d.dice}`).join('');
  return `${two ? a.versatileDice : a.damageDice}${extra}${flat} ${a.damageType}`;
}

/** Weapon attacks with buttons to roll to hit, damage and critical-hit damage. */
export function AttacksList({
  attacks,
  onAttack,
  onDamage,
}: {
  attacks: DerivedAttack[];
  onAttack: (a: DerivedAttack) => void;
  onDamage: (a: DerivedAttack, crit: boolean, twoHanded: boolean) => void;
}) {
  const t = useT();
  const styles = useStyles(makeStyles);
  // Versatile weapons can be swung in one or two hands; remembered per weapon while the tab is open.
  const [twoHanded, setTwoHanded] = useState<Record<string, boolean>>({});
  return (
    <View style={{ gap: 8 }}>
      {attacks.map((a) => {
        const key = `${a.itemIndex ?? 'unarmed'}-${a.name}`;
        const two = !!a.versatileDice && twoHanded[key] === true;
        return (
          <Card key={key}>
            <View style={styles.row}>
              <View style={styles.attack}>
                <Text>{a.name}</Text>
                <Text variant="label" tone="muted">
                  {a.range}
                  {a.versatileDice ? ` · ${t('combat.versatile', { dice: a.versatileDice })}` : ''}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text
                  variant="title"
                  accessibilityLabel={t('combat.toHit', {
                    bonus: formatModifier(a.attackBonus.value),
                  })}
                >
                  {formatModifier(a.attackBonus.value)}
                </Text>
                <Text variant="label">{damageText(a, two)}</Text>
              </View>
            </View>
            {a.versatileDice ? (
              <View style={styles.chips}>
                <Chip
                  label={t('combat.twoHanded', { dice: a.versatileDice })}
                  selected={two}
                  onPress={() => setTwoHanded((s) => ({ ...s, [key]: !two }))}
                  accessibilityLabel={t('combat.twoHandedFor', { name: a.name })}
                />
              </View>
            ) : null}
            <View style={styles.chips}>
              <Button
                label={t('combat.rollAttack')}
                variant="secondary"
                onPress={() => onAttack(a)}
                accessibilityLabel={t('combat.rollAttackFor', { name: a.name })}
              />
              <Button
                label={t('combat.rollDamage')}
                variant="secondary"
                onPress={() => onDamage(a, false, two)}
                accessibilityLabel={t('combat.rollDamageFor', { name: a.name })}
              />
              <Button
                label={t('combat.rollCrit')}
                variant="secondary"
                onPress={() => onDamage(a, true, two)}
                accessibilityLabel={t('combat.rollCritFor', { name: a.name })}
              />
            </View>
          </Card>
        );
      })}
    </View>
  );
}

/** Toggle chips for the 15 conditions. */
export function ConditionsEditor({
  conditions,
  active,
  onToggle,
}: {
  conditions: { index: string; name: string }[];
  active: string[];
  onToggle: (ref: string, on: boolean) => void;
}) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.chips}>
      {conditions.map((c) => {
        const ref = `srd:${c.index}`;
        const on = active.includes(ref);
        return (
          <Chip key={c.index} label={c.name} selected={on} onPress={() => onToggle(ref, !on)} />
        );
      })}
    </View>
  );
}

/** Exhaustion level 0-6 with the effect of the current level. */
export function ExhaustionStepper({
  level,
  onChange,
}: {
  level: number;
  onChange: (level: number) => void;
}) {
  const t = useT();
  return (
    <View style={{ gap: 4 }}>
      <Stepper label={t('combat.exhaustion')} value={level} min={0} max={6} onChange={onChange} />
      <Text variant="label" tone="muted" accessibilityLiveRegion="polite">
        {level === 0 ? t('combat.exhaustionNone') : t(`combat.exhaustionLevel.${level}`)}
      </Text>
    </View>
  );
}

export function InspirationToggle({
  on,
  onChange,
}: {
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  const t = useT();
  return <Chip label={t('combat.inspiration')} selected={on} onPress={() => onChange(!on)} />;
}
