import { StyleSheet, TextInput, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';
import { useTheme } from '@/theme/use-theme';

interface Props {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  autoCorrect?: boolean;
  testID?: string;
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { gap: t.space.xs },
    input: {
      minHeight: t.minTouch,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderRadius: t.radius.md,
      paddingHorizontal: t.space.md,
      paddingVertical: t.space.sm,
      color: t.colors.text,
      backgroundColor: t.colors.surface,
      ...t.type.body,
    },
    multiline: { minHeight: 96, textAlignVertical: 'top' },
  });

/** A labelled text input that is controlled by the caller (no form library needed). */
export function LabeledInput({
  label,
  value,
  onChangeText,
  placeholder,
  multiline,
  autoCapitalize,
  autoCorrect,
  testID,
}: Props) {
  const styles = useStyles(makeStyles);
  const theme = useTheme();
  return (
    <View style={styles.wrap}>
      <Text variant="label" tone="muted">
        {label}
      </Text>
      <TextInput
        testID={testID}
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.textMuted}
        multiline={multiline}
        autoCapitalize={autoCapitalize}
        autoCorrect={autoCorrect}
        style={[styles.input, multiline && styles.multiline]}
      />
    </View>
  );
}
