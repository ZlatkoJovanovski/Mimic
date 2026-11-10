import { useRouter, type Href } from 'expo-router';

import { ListItem } from '@/components/ui/ListItem';
import { Screen } from '@/components/ui/Screen';
import { useT } from '@/i18n';

const ITEMS = [
  { key: 'journal', href: '/more/journal' },
  { key: 'homebrew', href: '/more/homebrew' },
  { key: 'backup', href: '/more/backup' },
  { key: 'settings', href: '/more/settings' },
  { key: 'about', href: '/more/about' },
  { key: 'licenses', href: '/more/licenses' },
] as const;

export default function More() {
  const t = useT();
  const router = useRouter();
  return (
    <Screen>
      {ITEMS.map((i) => (
        <ListItem
          key={i.key}
          title={t(`more.${i.key}`)}
          onPress={() => router.push(i.href as Href)}
        />
      ))}
      {__DEV__ ? (
        <ListItem title={t('more.uiKit')} onPress={() => router.push('/dev/ui' as Href)} />
      ) : null}
    </Screen>
  );
}
