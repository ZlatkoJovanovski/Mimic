import { NativeTabs } from 'expo-router/native-tabs';

import { useT } from '@/i18n';

export default function TabsLayout() {
  const t = useT();
  return (
    <NativeTabs>
      <NativeTabs.Trigger name="characters">
        <NativeTabs.Trigger.Label>{t('tabs.characters')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.fill" md="person" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="combat">
        <NativeTabs.Trigger.Label>{t('tabs.combat')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="shield.fill" md="swords" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="dice">
        <NativeTabs.Trigger.Label>{t('tabs.dice')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="dice.fill" md="casino" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="compendium">
        <NativeTabs.Trigger.Label>{t('tabs.compendiumShort')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="book.fill" md="menu_book" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="more">
        <NativeTabs.Trigger.Label>{t('tabs.more')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="ellipsis" md="more_horiz" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
