import { useRouter, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/ui/Screen';
import { Tile, type TileIcon } from '@/components/ui/Tile';
import { useT } from '@/i18n';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

const ITEMS: { key: string; href: string; icon: TileIcon }[] = [
  {
    key: 'journal',
    href: '/more/journal',
    icon: { ios: 'book.closed.fill', android: 'menu_book' },
  },
  { key: 'homebrew', href: '/more/homebrew', icon: { ios: 'flask.fill', android: 'science' } },
  { key: 'backup', href: '/more/backup', icon: { ios: 'externaldrive.fill', android: 'backup' } },
  { key: 'settings', href: '/more/settings', icon: { ios: 'gearshape.fill', android: 'settings' } },
  { key: 'about', href: '/more/about', icon: { ios: 'info.circle.fill', android: 'info' } },
  {
    key: 'licenses',
    href: '/more/licenses',
    icon: { ios: 'doc.text.fill', android: 'description' },
  },
];

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.md },
    cell: { width: '47.5%' },
  });

export default function More() {
  const t = useT();
  const router = useRouter();
  const styles = useStyles(makeStyles);
  return (
    <Screen>
      <View style={styles.grid}>
        {ITEMS.map((i) => (
          <View key={i.key} style={styles.cell}>
            <Tile
              title={t(`more.${i.key}`)}
              subtitle={t(`more.${i.key}Hint`)}
              icon={i.icon}
              onPress={() => router.push(i.href as Href)}
            />
          </View>
        ))}
      </View>
    </Screen>
  );
}
