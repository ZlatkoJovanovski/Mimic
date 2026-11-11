import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { useT } from '@/i18n';
import { useReduceMotion } from '@/lib/use-reduce-motion';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

import { Text } from './Text';

interface Props {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
    sheet: {
      backgroundColor: t.colors.surface,
      borderTopLeftRadius: t.radius.lg,
      borderTopRightRadius: t.radius.lg,
      padding: t.space.lg,
      gap: t.space.md,
      maxHeight: '85%',
    },
  });

/** Bottom sheet built on Modal. Tapping the backdrop or the system back button closes it. */
export function Sheet({ visible, title, onClose, children }: Props) {
  const styles = useStyles(makeStyles);
  const t = useT();
  const reduceMotion = useReduceMotion();
  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduceMotion ? 'none' : 'slide'}
      onRequestClose={onClose}
    >
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessibilityLabel={t('common.close')}
        accessibilityRole="button"
      >
        <Pressable style={styles.sheet} accessible={false}>
          <Text variant="title" accessibilityRole="header">
            {title}
          </Text>
          <View>{children}</View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
