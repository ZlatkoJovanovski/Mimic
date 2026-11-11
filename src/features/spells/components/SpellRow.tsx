import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

import type { SpellListEntry } from '../spellcasting-data';

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    top: { flexDirection: 'row', justifyContent: 'space-between', gap: t.space.md },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm, alignItems: 'center' },
  });

interface Props {
  spell: SpellListEntry;
  /** The class prepares spells (cleric, druid, paladin, wizard). */
  prepares: boolean;
  canCast: boolean;
  onCast: () => void;
  onPrepare: (prepared: boolean) => void;
  onRemove: () => void;
  onOpen: () => void;
}

export function SpellRow({ spell, prepares, canCast, onCast, onPrepare, onRemove, onOpen }: Props) {
  const t = useT();
  const styles = useStyles(makeStyles);
  const tags = [
    spell.school,
    spell.castingTime,
    spell.concentration ? t('spells.concentration') : null,
    spell.ritual ? t('spells.ritual') : null,
    spell.homebrew ? t('homebrew.badge') : null,
  ].filter(Boolean);
  const showPrepare = prepares && spell.level > 0 && !spell.alwaysPrepared;
  return (
    <Card>
      <View style={styles.top}>
        <View style={{ flex: 1 }}>
          <Text accessibilityRole="button" onPress={onOpen}>
            {spell.name}
          </Text>
          <Text variant="label" tone="muted">
            {tags.join(' · ')}
          </Text>
        </View>
        {spell.alwaysPrepared ? (
          <Text variant="label" tone="primary">
            {t('spells.alwaysPrepared')}
          </Text>
        ) : null}
      </View>
      <View style={styles.actions}>
        {canCast ? (
          <Button
            label={t('spells.cast')}
            accessibilityLabel={t('spells.castSpell', { name: spell.name })}
            onPress={onCast}
          />
        ) : null}
        {showPrepare ? (
          <Chip
            label={t('spells.prepared')}
            selected={spell.prepared}
            onPress={() => onPrepare(!spell.prepared)}
          />
        ) : null}
        <Button
          label={t('spells.remove')}
          accessibilityLabel={t('spells.removeSpell', { name: spell.name })}
          variant="secondary"
          onPress={onRemove}
        />
      </View>
    </Card>
  );
}
