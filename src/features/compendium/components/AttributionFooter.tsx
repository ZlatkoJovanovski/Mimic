import { Pressable, StyleSheet } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    footer: {
      alignItems: 'center',
      gap: t.space.xs,
      paddingVertical: t.space.lg,
      paddingHorizontal: t.space.lg,
      minHeight: t.minTouch,
    },
    link: { flexDirection: 'row', alignItems: 'center', gap: t.space.xs },
    note: { textAlign: 'center' },
    pressed: { opacity: 0.6 },
  });

/** A quiet line under the categories: what the content is, and a link to the full credits. */
export function AttributionFooter({ onPress }: { onPress: () => void }) {
  const t = useT();
  const styles = useStyles(makeStyles);
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={t('compendium.attribution')}
      onPress={onPress}
      style={({ pressed }) => [styles.footer, pressed && styles.pressed]}
    >
      <Text variant="label" tone="muted" style={styles.note}>
        {t('compendium.attributionNote')}
      </Text>
      <Text variant="label" tone="primary" style={styles.link}>
        {t('compendium.attribution')}
      </Text>
    </Pressable>
  );
}
