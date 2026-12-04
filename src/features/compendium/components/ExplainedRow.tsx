import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Markdown } from '@/components/ui/Markdown';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    head: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space.md },
    body: { flex: 1, gap: 2 },
    more: { minHeight: t.minTouch, justifyContent: 'center' },
    help: { gap: t.space.xs },
  });

interface Props {
  title: string;
  /** What kind of thing it is: "Spell · 3rd-level evocation", "Weapon", "Rare magic item". */
  kind?: string;
  /** The facts that matter most (damage, AC, effect), in the accent colour. */
  highlights?: string;
  /** Secondary facts: casting time, range, weight, cost. */
  facts?: string;
  /** A short plain description. */
  summary?: string;
  /** The full description, shown when expanded. */
  details?: string;
  /** Plain-language notes shown when expanded (what a weapon property means). */
  help?: string[];
  actionLabel: string;
  actionAccessibilityLabel: string;
  actionDisabled?: boolean;
  onAction: () => void;
}

/**
 * One result when choosing what to add to a character: enough to decide without leaving the list,
 * with the full text a tap away.
 */
export function ExplainedRow({
  title,
  kind,
  highlights,
  facts,
  summary,
  details,
  help = [],
  actionLabel,
  actionAccessibilityLabel,
  actionDisabled,
  onAction,
}: Props) {
  const t = useT();
  const styles = useStyles(makeStyles);
  const [open, setOpen] = useState(false);
  const expandable = !!details || help.length > 0;
  return (
    <Card>
      <View style={styles.head}>
        <View style={styles.body}>
          <Text>{title}</Text>
          {kind ? (
            <Text variant="label" tone="muted">
              {kind}
            </Text>
          ) : null}
          {highlights ? (
            <Text variant="label" tone="primary">
              {highlights}
            </Text>
          ) : null}
          {facts ? (
            <Text variant="label" tone="muted">
              {facts}
            </Text>
          ) : null}
        </View>
        <Button
          label={actionLabel}
          accessibilityLabel={actionAccessibilityLabel}
          variant="secondary"
          disabled={actionDisabled}
          onPress={onAction}
        />
      </View>
      {summary && !open ? (
        <Text variant="label" numberOfLines={3}>
          {summary}
        </Text>
      ) : null}
      {open ? (
        <View style={styles.help}>
          {details ? <Markdown>{details}</Markdown> : null}
          {help.map((line) => (
            <Text key={line} variant="label">
              {line}
            </Text>
          ))}
        </View>
      ) : null}
      {expandable ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(open ? 'compendium.hideDetailsFor' : 'compendium.showDetailsFor', {
            name: title,
          })}
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen((o) => !o)}
          style={styles.more}
        >
          <Text variant="label" tone="primary">
            {t(open ? 'compendium.hideDetails' : 'compendium.showDetails')}
          </Text>
        </Pressable>
      ) : null}
    </Card>
  );
}
