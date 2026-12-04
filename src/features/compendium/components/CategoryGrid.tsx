import { StyleSheet, View } from 'react-native';

import { Tile } from '@/components/ui/Tile';
import { useT } from '@/i18n';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

import { KINDS, type CompendiumKind } from '../kinds';

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.md },
    cell: { width: '47.5%' },
  });

export function CategoryGrid({ onSelect }: { onSelect: (kind: CompendiumKind) => void }) {
  const t = useT();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.grid}>
      {KINDS.map((k) => (
        <View key={k.kind} style={styles.cell}>
          <Tile
            title={t(`compendium.kinds.${k.kind}`)}
            icon={k.icon}
            onPress={() => onSelect(k.kind)}
          />
        </View>
      ))}
    </View>
  );
}
