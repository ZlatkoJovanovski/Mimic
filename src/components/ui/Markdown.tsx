import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text as RNText, View } from 'react-native';

import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

import { parseMarkdown, type Span } from './markdown-parse';
import { Text } from './Text';

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    root: { gap: t.space.md },
    bold: { fontWeight: '700' },
    italic: { fontStyle: 'italic' },
    bullet: { flexDirection: 'row', gap: t.space.sm },
    bulletDot: { width: 12 },
    bulletBody: { flex: 1 },
    table: {
      borderWidth: 1,
      borderColor: t.colors.border,
      borderRadius: t.radius.sm,
      alignSelf: 'flex-start',
    },
    row: { flexDirection: 'row' },
    headerRow: { backgroundColor: t.colors.surfaceAlt },
    cell: {
      minWidth: 84,
      maxWidth: 220,
      paddingVertical: t.space.sm,
      paddingHorizontal: t.space.md,
      borderRightWidth: StyleSheet.hairlineWidth,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: t.colors.border,
    },
  });

function Spans({ spans, variant }: { spans: Span[]; variant?: 'body' | 'label' | 'title' }) {
  const styles = useStyles(makeStyles);
  return (
    <Text variant={variant ?? 'body'}>
      {spans.map((s, i) => (
        <RNText key={i} style={[s.bold && styles.bold, s.italic && styles.italic]}>
          {s.text}
        </RNText>
      ))}
    </Text>
  );
}

/** Renders SRD Markdown-lite text. Tables scroll horizontally. */
export function Markdown({ children }: { children: string }) {
  const styles = useStyles(makeStyles);
  const blocks = useMemo(() => parseMarkdown(children), [children]);

  return (
    <View style={styles.root}>
      {blocks.map((b, i) => {
        switch (b.type) {
          case 'heading':
            return (
              <View key={i} accessibilityRole="header">
                <Spans spans={b.spans} variant={b.level === 1 ? 'title' : 'label'} />
              </View>
            );
          case 'paragraph':
            return <Spans key={i} spans={b.spans} />;
          case 'list':
            return (
              <View key={i} style={{ gap: 4 }}>
                {b.items.map((item, j) => (
                  <View key={j} style={styles.bullet}>
                    <Text style={styles.bulletDot}>•</Text>
                    <View style={styles.bulletBody}>
                      <Spans spans={item} />
                    </View>
                  </View>
                ))}
              </View>
            );
          case 'table':
            return (
              <ScrollView key={i} horizontal showsHorizontalScrollIndicator>
                <View style={styles.table}>
                  <View style={[styles.row, styles.headerRow]}>
                    {b.header.map((cell, j) => (
                      <View key={j} style={styles.cell}>
                        <Spans spans={cell.map((s) => ({ ...s, bold: true }))} variant="label" />
                      </View>
                    ))}
                  </View>
                  {b.rows.map((row, r) => (
                    <View key={r} style={styles.row}>
                      {row.map((cell, j) => (
                        <View key={j} style={styles.cell}>
                          <Spans spans={cell} variant="label" />
                        </View>
                      ))}
                    </View>
                  ))}
                </View>
              </ScrollView>
            );
        }
      })}
    </View>
  );
}
