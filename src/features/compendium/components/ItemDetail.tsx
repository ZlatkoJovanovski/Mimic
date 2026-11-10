import { StyleSheet, View } from 'react-native';

import { Markdown } from '@/components/ui/Markdown';
import { Text } from '@/components/ui/Text';
import type { Equipment } from '@/db/srd/repos/equipment';
import type { MagicItem } from '@/db/srd/repos/magic-items';
import { useT } from '@/i18n';
import { refLabel } from '@/lib/ref-label';
import { sourceLabel, SRD_SOURCE_KEY } from '@/features/settings/legal';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

import { Badge, Facts } from './Facts';
import { describeArmor, describeWeapon, formatCp, propertyLabels } from '../format';

const makeStyles = (t: Theme) => StyleSheet.create({ wrap: { gap: t.space.lg } });

export function EquipmentDetail({ item }: { item: Equipment }) {
  const t = useT();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.wrap}>
      <View>
        <Text variant="title" accessibilityRole="header">
          {item.name}
        </Text>
        <Text tone="muted">{refLabel(item.category)}</Text>
      </View>
      <Facts
        facts={[
          { label: t('compendium.cost'), value: formatCp(item.costCp) },
          { label: t('compendium.weight'), value: item.weight ? `${item.weight} lb.` : '' },
          { label: t('compendium.weapon'), value: describeWeapon(item.weapon) },
          { label: t('compendium.armor'), value: describeArmor(item.armor) },
          { label: t('compendium.properties'), value: propertyLabels(item.properties) },
        ]}
      />
    </View>
  );
}

export function MagicItemDetail({ item }: { item: MagicItem }) {
  const t = useT();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.wrap}>
      <View>
        <Text variant="title" accessibilityRole="header">
          {item.name}
        </Text>
        <Text tone="muted">{item.rarity ? refLabel(item.rarity) : t('compendium.magicItem')}</Text>
      </View>
      {item.requiresAttunement ? <Badge label={t('compendium.attunement')} /> : null}
      <Markdown>{item.desc}</Markdown>
      {item.source !== SRD_SOURCE_KEY ? (
        <Text variant="label" tone="muted">
          {t('compendium.sourceLine', { source: sourceLabel(item.source) })}
        </Text>
      ) : null}
    </View>
  );
}
