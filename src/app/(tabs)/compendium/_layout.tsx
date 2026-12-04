import { Stack } from 'expo-router';

import { useT } from '@/i18n';

export default function CompendiumLayout() {
  const t = useT();
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: t('tabs.compendium') }} />
      <Stack.Screen name="ask" options={{ title: t('oracle.title') }} />
      <Stack.Screen name="[kind]/index" options={{ title: t('tabs.compendium') }} />
      <Stack.Screen name="[kind]/[ref]" options={{ title: '' }} />
    </Stack>
  );
}
