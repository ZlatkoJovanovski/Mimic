import { Stack } from 'expo-router';

import { useT } from '@/i18n';

export default function Layout() {
  const t = useT();
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: t('tabs.characters') }} />
    </Stack>
  );
}
