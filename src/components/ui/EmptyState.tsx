import { StyleSheet, View } from 'react-native';

import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

import { Button } from './Button';
import { Text } from './Text';

interface Props {
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { alignItems: 'center', gap: t.space.md, padding: t.space.xxl },
    center: { textAlign: 'center' },
  });

export function EmptyState({ title, message, actionLabel, onAction }: Props) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.wrap}>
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
