import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Text } from '@/components/ui/Text';
import { LabeledInput } from '@/features/creation/components/LabeledInput';
import { useHomebrewList } from '@/features/homebrew/hooks/use-homebrew';
import { useInventoryActions, useItemSearch } from '@/features/inventory/hooks/use-inventory';
import { useT } from '@/i18n';

type Mode = 'equipment' | 'magic' | 'homebrew' | 'custom';

export default function AddItem() {
  const t = useT();
  const { id } = useLocalSearchParams<{ id: string }>();
  const actions = useInventoryActions(id);
  const [mode, setMode] = useState<Mode>('equipment');
  const [query, setQuery] = useState('');
  const [name, setName] = useState('');
  const [weight, setWeight] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [added, setAdded] = useState<string | null>(null);

  const homebrew = useHomebrewList({ kind: 'item', query: query.trim() || undefined });
  const search = useItemSearch(mode === 'magic' ? 'magic' : 'equipment', query.trim());

  const addCustom = () => {
    const w = weight.trim() === '' ? null : Number(weight);
    actions.add.mutate(
      {
        customName: name,
        quantity: Number(quantity) || 1,
        weightEachOverride: w !== null && Number.isFinite(w) && w >= 0 ? w : null,
      },
      {
        onSuccess: () => {
          setAdded(name.trim());
          setName('');
          setWeight('');
          setQuantity('1');
        },
      },
    );
  };

  return (
    <>
      <Stack.Screen options={{ title: t('inventory.addTitle') }} />
      <Screen>
        <SegmentedControl<Mode>
          options={[
            { value: 'equipment', label: t('inventory.modeEquipment') },
            { value: 'magic', label: t('inventory.modeMagic') },
            { value: 'homebrew', label: t('inventory.modeHomebrew') },
            { value: 'custom', label: t('inventory.modeCustom') },
          ]}
          value={mode}
          onChange={setMode}
        />
        {added ? (
          <Text variant="label" tone="primary" accessibilityLiveRegion="polite">
            {t('inventory.addedItem', { name: added })}
          </Text>
        ) : null}

        {mode === 'custom' ? (
          <View style={{ gap: 12 }}>
            <LabeledInput label={t('inventory.itemName')} value={name} onChangeText={setName} />
            <LabeledInput
              label={t('inventory.itemWeight')}
              value={weight}
              onChangeText={(v) => setWeight(v.replace(/[^0-9.]/g, ''))}
            />
            <LabeledInput
              label={t('inventory.itemQuantity')}
              value={quantity}
              onChangeText={(v) => setQuantity(v.replace(/[^0-9]/g, ''))}
            />
            {actions.add.error ? <Text tone="danger">{actions.add.error.message}</Text> : null}
            <Button
              label={t('inventory.addCustom')}
              disabled={name.trim() === ''}
              onPress={addCustom}
            />
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            <LabeledInput label={t('inventory.search')} value={query} onChangeText={setQuery} />
            {(mode === 'homebrew'
              ? (homebrew.data ?? []).map((h) => ({
                  ref: `hb:${h.id}`,
                  name: h.name,
                  detail: h.kind === 'item' ? `${h.data.category} · ${t('homebrew.badge')}` : '',
                }))
              : (search.data ?? [])
            ).map((item) => (
              <View
                key={item.ref}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text>{item.name}</Text>
                  <Text variant="label" tone="muted">
                    {item.detail}
                  </Text>
                </View>
                <Button
                  label={t('inventory.addShort')}
                  accessibilityLabel={t('inventory.addItem', { name: item.name })}
                  variant="secondary"
                  onPress={() =>
                    actions.add.mutate(
                      { itemRef: item.ref },
                      { onSuccess: () => setAdded(item.name) },
                    )
                  }
                />
              </View>
            ))}
          </View>
        )}
      </Screen>
    </>
  );
}
