import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';
import { useTheme } from '@/theme/use-theme';

import { Text } from './Text';

interface Props<F extends FieldValues> extends Omit<TextInputProps, 'value' | 'onChangeText'> {
  control: Control<F>;
  name: FieldPath<F>;
  label: string;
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
      color: t.colors.text,
      backgroundColor: t.colors.surface,
      ...t.type.body,
    },
    inputError: { borderColor: t.colors.danger },
  });

/** React Hook Form wrapper. Shows the validation message under the field. */
export function TextField<F extends FieldValues>({ control, name, label, ...rest }: Props<F>) {
  const styles = useStyles(makeStyles);
  const t = useTheme();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <View style={styles.wrap}>
          <Text variant="label" tone="muted">
            {label}
          </Text>
          <TextInput
            {...rest}
            accessibilityLabel={label}
            placeholderTextColor={t.colors.textMuted}
            value={field.value == null ? '' : String(field.value)}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            style={[styles.input, fieldState.error && styles.inputError]}
          />
          {fieldState.error?.message ? (
            <Text variant="label" tone="danger" accessibilityLiveRegion="polite">
              {fieldState.error.message}
            </Text>
          ) : null}
        </View>
      )}
    />
  );
}
