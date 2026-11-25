import { SectionHeader } from '@/components/ui/SectionHeader';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import type { EncumbranceResult } from '@/rules/encumbrance';
import type { Purse } from '@/rules/currency';
import { canAttune, canPutInContainer, groupByContainer, MAX_ATTUNED } from '@/rules/inventory';

import { useInventoryActions } from '../hooks/use-inventory';
import type { InventoryEntry } from '../inventory-data';
import { CurrencyCard } from './CurrencyCard';
import { EncumbranceBar } from './EncumbranceBar';
import { ItemRow } from './ItemRow';

interface Props {
  characterId: string;
  items: InventoryEntry[];
  purse: Purse;
  load: EncumbranceResult & { carried: number };
}

export function InventoryTab({ characterId, items, purse, load }: Props) {
  const t = useT();
  const router = useRouter();
  const actions = useInventoryActions(characterId);
  const [moving, setMoving] = useState<InventoryEntry | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  const attunedCount = items.filter((i) => i.attuned).length;
  const nameOf = (id: string | null) => items.find((i) => i.id === id)?.name ?? '';

  const attune = (item: InventoryEntry, attuned: boolean) => {
    if (attuned && !canAttune(attunedCount)) {
      setWarning(t('inventory.attunementLimit', { max: MAX_ATTUNED }));
      return;
    }
    setWarning(null);
    actions.update.mutate({ id: item.id, patch: { attuned } });
  };

  const moveTo = (item: InventoryEntry, containerId: string | null) => {
    actions.update.mutate({ id: item.id, patch: { containerId } });
    setMoving(null);
  };

  const groups = groupByContainer(items);

  return (
    <View style={{ gap: 16 }}>
      <EncumbranceBar load={load} />
      <CurrencyCard purse={purse} onChange={(p) => actions.coins.mutate(p)} />

      <Text variant="label" tone="muted">
        {t('inventory.attunedCount', { count: attunedCount, max: MAX_ATTUNED })}
      </Text>
      {warning ? (
        <Text tone="danger" accessibilityLiveRegion="polite">
          {warning}
        </Text>
      ) : null}
      {actions.update.error ? <Text tone="danger">{actions.update.error.message}</Text> : null}

      <Button
        label={t('inventory.add')}
        onPress={() => router.push(`/characters/${characterId}/inventory/add` as Href)}
      />

      {items.length === 0 ? <Text tone="muted">{t('inventory.empty')}</Text> : null}

      {groups.map((g) =>
        g.items.length === 0 ? null : (
          <View key={g.container?.id ?? 'loose'} style={{ gap: 8 }}>
            {g.container ? (
              <SectionHeader>{t('inventory.inside', { name: g.container.name })}</SectionHeader>
            ) : null}
            {g.items.map((item) => (
              <ItemRow
                key={item.id}
                item={item}
                onQuantity={(quantity) =>
                  actions.update.mutate({ id: item.id, patch: { quantity } })
                }
                onEquip={(equipped) => actions.update.mutate({ id: item.id, patch: { equipped } })}
                onAttune={(attuned) => attune(item, attuned)}
                onMove={() => setMoving(item)}
                onRemove={() => actions.remove.mutate(item.id)}
              />
            ))}
          </View>
        ),
      )}

      {moving ? (
        <Sheet
          visible
          title={t('inventory.moveTitle', { name: moving.name })}
          onClose={() => setMoving(null)}
        >
          <View style={{ gap: 8 }}>
            <Button
              label={t('inventory.notInContainer')}
              variant={moving.containerId === null ? 'primary' : 'secondary'}
              onPress={() => moveTo(moving, null)}
            />
            {items
              .filter((i) => i.isContainer && canPutInContainer(items, moving.id, i.id))
              .map((i) => (
                <Button
                  key={i.id}
                  label={i.name}
                  accessibilityLabel={t('inventory.putIn', { name: i.name })}
                  variant={moving.containerId === i.id ? 'primary' : 'secondary'}
                  onPress={() => moveTo(moving, i.id)}
                />
              ))}
            {moving.containerId ? (
              <Text variant="label" tone="muted">
                {t('inventory.currentlyIn', { name: nameOf(moving.containerId) })}
              </Text>
            ) : null}
          </View>
        </Sheet>
      ) : null}
    </View>
  );
}
