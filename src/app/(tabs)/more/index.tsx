import { useRouter, type Href } from 'expo-router';
import { useMemo } from 'react';

import { ListItem } from '@/components/ui/ListItem';
import { Screen } from '@/components/ui/Screen';
import { describeDiagnostics, readDiagnostics } from '@/db/diagnostics';
import { useT } from '@/i18n';

const ITEMS = [
  { key: 'journal', href: '/more/journal' },
  { key: 'homebrew', href: '/more/homebrew' },
  { key: 'backup', href: '/more/backup' },
  { key: 'settings', href: '/more/settings' },
  { key: 'about', href: '/more/about' },
  { key: 'licenses', href: '/more/licenses' },
] as const;

/** Dev-only: facts about the on-device databases, or null if they are not available. */
function useDiagnostics(): string | null {
  return useMemo(() => {
    if (!__DEV__) return null;
    try {
      return describeDiagnostics(readDiagnostics());
    } catch {
      return null;
    }
  }, []);
}

export default function More() {
  const t = useT();
  const router = useRouter();
  const diagnostics = useDiagnostics();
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
      {__DEV__ ? (
        <ListItem title={t('more.perf')} onPress={() => router.push('/dev/perf' as Href)} />
      ) : null}
      {diagnostics ? <ListItem title={t('more.database')} subtitle={diagnostics} /> : null}
    </Screen>
  );
}
