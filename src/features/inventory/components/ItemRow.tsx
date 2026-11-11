import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { Stepper } from '@/components/ui/Stepper';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';

import type { InventoryEntry } from '../inventory-data';

interface Props {
  item: InventoryEntry;
  onQuantity: (quantity: number) => void;
  onEquip: (equipped: boolean) => void;
  onAttune: (attuned: boolean) => void;
  onMove: () => void;
  onRemove: () => void;
}

export function ItemRow({ item, onQuantity, onEquip, onAttune, onMove, onRemove }: Props) {
  const t = useT();
  const weight =
    item.weightEach === null
      ? null
      : t('inventory.weight', {
          each: item.weightEach,
          total: Math.round(item.weightEach * item.quantity * 100) / 100,
        });
  return (
    <Card>
      <View>
        <Text>{item.name}</Text>
        <Text variant="label" tone="muted">
          {[item.category, weight, item.homebrew ? t('homebrew.badge') : null]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      </View>
      <Stepper
        label={t('inventory.quantity', { name: item.name })}
        value={item.quantity}
        min={1}
        max={9999}
        onChange={onQuantity}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {item.equippable ? (
          <Chip
            label={t(item.equipped ? 'inventory.unequip' : 'inventory.equip')}
            accessibilityLabel={t(item.equipped ? 'inventory.unequipItem' : 'inventory.equipItem', {
              name: item.name,
            })}
            selected={item.equipped}
            onPress={() => onEquip(!item.equipped)}
          />
        ) : null}
        {item.requiresAttunement || item.attuned ? (
          <Chip
            label={t(item.attuned ? 'inventory.unattune' : 'inventory.attune')}
            accessibilityLabel={t(
              item.attuned ? 'inventory.unattuneItem' : 'inventory.attuneItem',
              {
                name: item.name,
              },
            )}
            selected={item.attuned}
            onPress={() => onAttune(!item.attuned)}
          />
        ) : null}
        <Button
          label={t('inventory.move')}
          accessibilityLabel={t('inventory.moveItem', { name: item.name })}
          variant="secondary"
          onPress={onMove}
        />
        <Button
          label={t('inventory.remove')}
          accessibilityLabel={t('inventory.removeItem', { name: item.name })}
          variant="secondary"
          onPress={onRemove}
        />
      </View>
    </Card>
  );
}
