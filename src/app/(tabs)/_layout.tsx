import { NativeTabs } from 'expo-router/native-tabs';

import { useT } from '@/i18n';

// Icon-only tab bar: page titles live in each screen header. The label is hidden
// visually but still announced by screen readers via accessibilityLabel.
export default function TabsLayout() {
  const t = useT();
  return (
    <NativeTabs>
      <NativeTabs.Trigger name="characters" accessibilityLabel={t('tabs.characters')}>
        <NativeTabs.Trigger.Label hidden>{t('tabs.characters')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.fill" md="person" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="combat" accessibilityLabel={t('tabs.combat')}>
        <NativeTabs.Trigger.Label hidden>{t('tabs.combat')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="shield.fill" md="swords" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="dice" accessibilityLabel={t('tabs.dice')}>
        <NativeTabs.Trigger.Label hidden>{t('tabs.dice')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="dice.fill" md="casino" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="compendium" accessibilityLabel={t('tabs.compendium')}>
        <NativeTabs.Trigger.Label hidden>{t('tabs.compendium')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="book.fill" md="menu_book" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="more" accessibilityLabel={t('tabs.more')}>
        <NativeTabs.Trigger.Label hidden>{t('tabs.more')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="ellipsis" md="more_horiz" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
