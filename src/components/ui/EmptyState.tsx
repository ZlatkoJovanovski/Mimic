import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';

import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';
import { useTheme } from '@/theme/use-theme';

import { Button } from './Button';
import { Text } from './Text';

interface Props {
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  /** A decorative icon above the title (hidden from screen readers). */
  icon?: SymbolViewProps['name'];
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { alignItems: 'center', gap: t.space.md, padding: t.space.xxl },
    center: { textAlign: 'center' },
  });

export function EmptyState({ title, message, actionLabel, onAction, icon }: Props) {
  const styles = useStyles(makeStyles);
  const theme = useTheme();
  return (
    <View style={styles.wrap}>
      {icon ? (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <SymbolView name={icon} size={48} tintColor={theme.colors.textMuted} />
        </View>
      ) : null}
      <Text variant="title" style={styles.center}>
        {title}
      </Text>
      {message ? (
        <Text tone="muted" style={styles.center}>
          {message}
        </Text>
      ) : null}
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} /> : null}
    </View>
  );
}
