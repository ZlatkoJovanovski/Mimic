import { SectionHeader } from '@/components/ui/SectionHeader';
import { StyleSheet, View } from 'react-native';

import { Markdown } from '@/components/ui/Markdown';
import { Text } from '@/components/ui/Text';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

const makeStyles = (t: Theme) => StyleSheet.create({ wrap: { gap: t.space.lg } });

/** Conditions, rule sections, feats and features: a title and Markdown text. */
export function RuleDetail({
  title,
  subtitle,
  text,
}: {
  title: string;
  subtitle?: string;
  text: string;
}) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.wrap}>
      <View>
        <SectionHeader>{title}</SectionHeader>
        {subtitle ? <Text tone="muted">{subtitle}</Text> : null}
      </View>
      <Markdown>{text}</Markdown>
    </View>
  );
}
