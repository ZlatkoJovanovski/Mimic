import { Text as RNText, type TextProps } from 'react-native';

import { useTheme } from '@/theme/use-theme';

export type TextVariant = 'display' | 'title' | 'body' | 'label' | 'mono';
export type TextTone = 'default' | 'muted' | 'primary' | 'danger' | 'onPrimary';

interface Props extends TextProps {
  variant?: TextVariant;
  tone?: TextTone;
}

export function Text({ variant = 'body', tone = 'default', style, ...rest }: Props) {
  const t = useTheme();
  const color = {
    default: t.colors.text,
    muted: t.colors.textMuted,
    primary: t.colors.primary,
    danger: t.colors.danger,
    onPrimary: t.colors.onPrimary,
  }[tone];
  return <RNText {...rest} style={[t.type[variant], { color }, style]} />;
}
