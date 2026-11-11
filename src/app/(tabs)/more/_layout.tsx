import { Stack } from 'expo-router';

import { useT } from '@/i18n';

export default function MoreLayout() {
  const t = useT();
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: t('tabs.more') }} />
      <Stack.Screen name="journal/index" options={{ title: t('more.journal') }} />
      <Stack.Screen name="journal/[noteId]" options={{ title: t('more.journal') }} />
      <Stack.Screen name="homebrew/index" options={{ title: t('more.homebrew') }} />
      <Stack.Screen name="homebrew/[kind]/[id]" options={{ title: t('more.homebrew') }} />
      <Stack.Screen name="backup" options={{ title: t('more.backup') }} />
      <Stack.Screen name="settings" options={{ title: t('more.settings') }} />
      <Stack.Screen name="about" options={{ title: t('more.about') }} />
      <Stack.Screen name="licenses" options={{ title: t('more.licenses') }} />
    </Stack>
  );
}
