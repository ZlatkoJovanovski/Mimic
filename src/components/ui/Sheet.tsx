import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, StyleSheet, View } from 'react-native';
import {
  initialWindowMetrics,
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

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

const PADDING = 16;

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    keyboard: { flex: 1 },
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
    sheet: {
      backgroundColor: t.colors.surface,
      borderTopLeftRadius: t.radius.lg,
      borderTopRightRadius: t.radius.lg,
      paddingHorizontal: PADDING,
      paddingTop: PADDING,
      gap: t.space.md,
      maxHeight: '85%',
    },
  });

/** Used until the phone reports its real insets (and in tests, which have none). */
const NO_INSETS = {
  frame: { x: 0, y: 0, width: 0, height: 0 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

/** The sheet itself, padded at the bottom so it clears the navigation bar (edge-to-edge). */
function Panel({ title, children }: { title: string; children: ReactNode }) {
  const styles = useStyles(makeStyles);
  const insets = useSafeAreaInsets();
  return (
    <Pressable
      style={[styles.sheet, { paddingBottom: PADDING + insets.bottom }]}
      accessible={false}
    >
      <Text variant="title" accessibilityRole="header">
        {title}
      </Text>
      <View>{children}</View>
    </Pressable>
  );
}

/**
 * Bottom sheet built on Modal. Tapping the backdrop or the system back button closes it. It sits
 * above the navigation bar and moves up when the keyboard opens.
 */
export function Sheet({ visible, title, onClose, children }: Props) {
  const styles = useStyles(makeStyles);
  const t = useT();
  const reduceMotion = useReduceMotion();
  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType={reduceMotion ? 'none' : 'slide'}
      onRequestClose={onClose}
    >
      {/* A modal is a separate window, so it needs its own safe area provider. */}
      <SafeAreaProvider initialMetrics={initialWindowMetrics ?? NO_INSETS}>
        <KeyboardAvoidingView style={styles.keyboard} behavior="padding">
          <Pressable
            style={styles.backdrop}
            onPress={onClose}
            accessibilityLabel={t('common.close')}
            accessibilityRole="button"
          >
            <Panel title={title}>{children}</Panel>
          </Pressable>
        </KeyboardAvoidingView>
      </SafeAreaProvider>
    </Modal>
  );
}
