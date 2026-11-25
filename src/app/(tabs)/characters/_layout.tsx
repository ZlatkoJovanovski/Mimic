import { Stack } from 'expo-router';

import { useT } from '@/i18n';

export default function Layout() {
  const t = useT();
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: t('tabs.characters') }} />
      <Stack.Screen name="new/index" options={{ title: t('characters.newTitle') }} />
      <Stack.Screen name="[id]/index" options={{ title: t('characters.sheetTitle') }} />
      <Stack.Screen name="[id]/modifiers" options={{ title: t('modifiers.title') }} />
      <Stack.Screen
        name="[id]/homebrew-features"
        options={{ title: t('homebrewFeatures.title') }}
      />
      <Stack.Screen name="[id]/edit" options={{ title: t('edit.title') }} />
      <Stack.Screen name="[id]/level-up" options={{ title: t('levelUp.title') }} />
      <Stack.Screen name="[id]/spells/add" options={{ title: t('spells.addTitle') }} />
      <Stack.Screen name="[id]/inventory/add" options={{ title: t('inventory.addTitle') }} />
      <Stack.Screen name="[id]/rest" options={{ title: t('rest.shortTitle') }} />
    </Stack>
  );
}
