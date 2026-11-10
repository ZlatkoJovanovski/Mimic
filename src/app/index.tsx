import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useSettings, type ColorSchemeSetting } from '@/stores/settings';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

const OPTIONS: ColorSchemeSetting[] = ['system', 'light', 'dark'];

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    root: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: t.space.lg,
      backgroundColor: t.colors.surface,
    },
    title: { ...t.type.display, color: t.colors.primary },
    row: { flexDirection: 'row', gap: t.space.sm },
    chip: {
      minHeight: t.minTouch,
      paddingHorizontal: t.space.lg,
      justifyContent: 'center',
      borderRadius: t.radius.pill,
      borderWidth: 1,
      borderColor: t.colors.border,
    },
    chipActive: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
    chipText: { ...t.type.label, color: t.colors.text },
    chipTextActive: { color: t.colors.onPrimary },
  });

// Temporary placeholder: proves theming and persistence. Replaced by the tab shell in P0.8.
export default function Index() {
  const styles = useStyles(makeStyles);
  const scheme = useSettings((s) => s.colorScheme);
  const setScheme = useSettings((s) => s.setColorScheme);

  return (
    <View style={styles.root}>
      <Text style={styles.title}>Mimic</Text>
      <View style={styles.row}>
        {OPTIONS.map((o) => (
          <Pressable
            key={o}
            accessibilityRole="button"
            accessibilityLabel={`Theme ${o}`}
            accessibilityState={{ selected: scheme === o }}
            onPress={() => setScheme(o)}
            style={[styles.chip, scheme === o && styles.chipActive]}
          >
            <Text style={[styles.chipText, scheme === o && styles.chipTextActive]}>{o}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
