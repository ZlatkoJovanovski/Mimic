import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

import type { OracleResult } from '../ask';

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    quote: {
      borderLeftWidth: 3,
      borderLeftColor: t.colors.primary,
      paddingLeft: t.space.md,
    },
    hit: { color: t.colors.primary, fontWeight: '700' },
    compact: { gap: t.space.xs },
    pressed: { opacity: 0.75 },
  });

const Quote = ({ result, lines }: { result: OracleResult; lines?: number }) => {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.quote}>
      <Text numberOfLines={lines}>
        {result.parts.map((p, i) => (
          <RNText key={i} style={p.hit ? styles.hit : undefined}>
            {p.text}
          </RNText>
        ))}
      </Text>
    </View>
  );
};

/** Where an entry comes from: "Conditions · SRD 5.1". */
export function useCitation() {
  const t = useT();
  return (r: OracleResult) => `${t(`oracle.kind.${r.kind}`)} · ${r.source}`;
}

/** The best match: the quoted rules text, its source, and a way into the full entry. */
export function AnswerCard({
  result,
  partial,
  onOpen,
}: {
  result: OracleResult;
  partial: boolean;
  onOpen: () => void;
}) {
  const t = useT();
  const cite = useCitation();
  return (
    <Card>
      <Text variant="label" tone="muted">
        {t(partial ? 'oracle.partialTitle' : 'oracle.answerTitle')}
      </Text>
      <Text variant="title" accessibilityRole="header">
        {result.name}
      </Text>
      <Text variant="label" tone="muted">
        {cite(result)}
      </Text>
      <Quote result={result} />
      {partial ? (
        <Text variant="label" tone="muted">
          {t('oracle.partialNote')}
        </Text>
      ) : null}
      <Button
        label={t('oracle.open')}
        variant="secondary"
        accessibilityLabel={t('oracle.openFor', { name: result.name })}
        onPress={onOpen}
      />
    </Card>
  );
}

/** A further match: name, source and the start of the quote. Tap to open the entry. */
export function MoreResult({ result, onOpen }: { result: OracleResult; onOpen: () => void }) {
  const t = useT();
  const styles = useStyles(makeStyles);
  const cite = useCitation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('oracle.resultLabel', {
        name: result.name,
        kind: t(`oracle.kind.${result.kind}`),
        source: result.source,
      })}
      onPress={onOpen}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <Card style={styles.compact}>
        <Text>{result.name}</Text>
        <Text variant="label" tone="muted">
          {cite(result)}
        </Text>
        <Quote result={result} lines={3} />
      </Card>
    </Pressable>
  );
}
