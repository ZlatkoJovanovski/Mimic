import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';
import { useTheme } from '@/theme/use-theme';

import { Text } from './Text';

interface Props {
  /** Null hides the snackbar. */
  message: string | null;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss: () => void;
  durationMs?: number;
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { position: 'absolute', left: t.space.lg, right: t.space.lg, bottom: t.space.lg },
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: t.space.md,
      minHeight: t.minTouch,
      paddingLeft: t.space.lg,
      borderRadius: t.radius.md,
      backgroundColor: t.colors.text,
    },
    action: { minHeight: t.minTouch, justifyContent: 'center', paddingHorizontal: t.space.lg },
  });

/** Transient message with an optional action (for example Undo). Hides itself after `durationMs`. */
export function Snackbar({ message, actionLabel, onAction, onDismiss, durationMs = 5000 }: Props) {
  const styles = useStyles(makeStyles);
  const theme = useTheme();

  useEffect(() => {
    if (message === null) return;
    const id = setTimeout(onDismiss, durationMs);
    return () => clearTimeout(id);
  }, [message, durationMs, onDismiss]);

  if (message === null) return null;
  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <View style={styles.bar} accessibilityRole="alert" accessibilityLiveRegion="polite">
        <Text variant="label" style={{ flex: 1, color: theme.colors.surface }}>
          {message}
        </Text>
        {actionLabel && onAction ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={actionLabel}
            onPress={() => {
              onAction();
              onDismiss();
            }}
            style={styles.action}
          >
            <Text variant="label" tone="primary" style={{ color: theme.colors.inverseAction }}>
              {actionLabel}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
