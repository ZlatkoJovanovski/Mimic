import { StyleSheet, TextInput, View } from 'react-native';

import { IconButton } from '@/components/ui/IconButton';
import { useT } from '@/i18n';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';
import { useTheme } from '@/theme/use-theme';

interface Props {
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: t.minTouch,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.surfaceAlt,
      paddingLeft: t.space.lg,
    },
    input: { flex: 1, color: t.colors.text, ...t.type.body, paddingVertical: t.space.sm },
  });

export function SearchBar({ value, onChangeText, placeholder, autoFocus }: Props) {
  const t = useT();
  const theme = useTheme();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.wrap}>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder ?? t('compendium.searchPlaceholder')}
        placeholderTextColor={theme.colors.textMuted}
        accessibilityLabel={placeholder ?? t('compendium.searchPlaceholder')}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        autoFocus={autoFocus}
        style={styles.input}
      />
      {value.length > 0 ? (
        <IconButton
          icon={{ ios: 'xmark.circle.fill', android: 'close' }}
          accessibilityLabel={t('compendium.clear')}
          onPress={() => onChangeText('')}
        />
      ) : null}
    </View>
  );
}
