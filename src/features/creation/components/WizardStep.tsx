import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

interface Props {
  title: string;
  /** "Step 2 of 4". */
  progress?: { index: number; total: number };
  children: ReactNode;
  nextLabel?: string;
  onNext: () => void;
  /** Why the Next button is disabled (shown above it). */
  blockedReason?: string | null;
  busy?: boolean;
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.surface },
    content: { padding: t.space.lg, gap: t.space.lg, paddingBottom: t.space.xxl },
    footer: {
      padding: t.space.lg,
      gap: t.space.sm,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: t.colors.border,
      backgroundColor: t.colors.surface,
    },
  });

/** Common frame for every wizard step: title, progress, scrolling body and a pinned Next button. */
export function WizardStep({
  title,
  progress,
  children,
  nextLabel,
  onNext,
  blockedReason,
  busy,
}: Props) {
  const t = useT();
  const styles = useStyles(makeStyles);
  return (
    <SafeAreaView style={styles.safe} edges={['left', 'right', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {progress ? (
          <Text variant="label" tone="muted">
            {t('creation.stepOf', { index: progress.index, total: progress.total })}
          </Text>
        ) : null}
        <Text variant="title" accessibilityRole="header">
          {title}
        </Text>
        {children}
      </ScrollView>
      <View style={styles.footer}>
        {blockedReason ? (
          <Text variant="label" tone="muted" accessibilityLiveRegion="polite">
            {blockedReason}
          </Text>
        ) : null}
        <Button
          testID="wizard-next"
          label={nextLabel ?? t('creation.next')}
          onPress={onNext}
          disabled={!!blockedReason || busy}
        />
      </View>
    </SafeAreaView>
  );
}
