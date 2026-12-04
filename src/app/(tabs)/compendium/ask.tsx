import { Stack, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { Screen } from '@/components/ui/Screen';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Text } from '@/components/ui/Text';
import { hrefForHit } from '@/features/compendium/kinds';
import { AnswerCard, MoreResult } from '@/features/oracle/components/ResultCard';
import { useAsk } from '@/features/oracle/hooks/use-ask';
import { useVoiceQuestion } from '@/features/oracle/hooks/use-voice';
import { useT } from '@/i18n';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';
import { useTheme } from '@/theme/use-theme';

const EXAMPLES = [
  'How does grappling work?',
  'Can I make an AoO when someone runs away?',
  'What does the prone condition do?',
  'How does concentration work?',
];

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    box: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: t.minTouch,
      borderWidth: 1,
      borderColor: t.colors.border,
      borderRadius: t.radius.lg,
      backgroundColor: t.colors.surfaceAlt,
      paddingLeft: t.space.lg,
    },
    input: { flex: 1, color: t.colors.text, ...t.type.body, paddingVertical: t.space.md },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm },
    list: { gap: t.space.md },
    listening: { color: t.colors.primary },
  });

const open = (router: ReturnType<typeof useRouter>, kind: string, ref: string) => {
  const href = hrefForHit({ kind, ref, source: 'srd' });
  if (href) router.push(href as Href);
};

/** Ask a rules question in your own words (typed or spoken) and get the matching SRD passages. */
export default function Ask() {
  const t = useT();
  const theme = useTheme();
  const styles = useStyles(makeStyles);
  const router = useRouter();
  const [text, setText] = useState('');
  const [asked, setAsked] = useState('');
  const [otherBooks, setOtherBooks] = useState(false);
  const answer = useAsk(asked, otherBooks);

  const ask = (q: string) => {
    setText(q);
    setAsked(q.trim());
  };
  const voice = useVoiceQuestion(ask);
  const data = answer.data;

  return (
    <>
      <Stack.Screen options={{ title: t('oracle.title') }} />
      <Screen>
        <Text tone="muted">{t('oracle.intro')}</Text>

        <View style={styles.box}>
          <TextInput
            value={voice.listening && voice.heard ? voice.heard : text}
            onChangeText={setText}
            placeholder={t('oracle.placeholder')}
            placeholderTextColor={theme.colors.textMuted}
            accessibilityLabel={t('oracle.questionLabel')}
            returnKeyType="search"
            onSubmitEditing={() => ask(text)}
            multiline={false}
            style={styles.input}
          />
          {voice.available ? (
            <IconButton
              icon={{
                ios: voice.listening ? 'stop.circle.fill' : 'mic.fill',
                android: voice.listening ? 'stop_circle' : 'mic',
              }}
              accessibilityLabel={t(voice.listening ? 'oracle.stopListening' : 'oracle.listen')}
              onPress={voice.listening ? voice.stop : () => void voice.start()}
            />
          ) : null}
        </View>

        {voice.listening ? (
          <Text variant="label" style={styles.listening} accessibilityLiveRegion="polite">
            {t('oracle.listening')}
          </Text>
        ) : null}
        {voice.problem ? (
          <Text variant="label" tone="danger" accessibilityLiveRegion="polite">
            {t(`oracle.voice.${voice.problem}`)}
          </Text>
        ) : null}

        <Button
          label={t('oracle.ask')}
          disabled={text.trim().length === 0}
          onPress={() => ask(text)}
        />
        <View style={styles.chips}>
          <Chip
            label={t('oracle.otherBooks')}
            selected={otherBooks}
            onPress={() => setOtherBooks((v) => !v)}
          />
        </View>

        {asked === '' ? (
          <>
            <SectionHeader>{t('oracle.tryTitle')}</SectionHeader>
            <View style={styles.chips}>
              {EXAMPLES.map((q) => (
                <Chip key={q} label={q} selected={false} onPress={() => ask(q)} />
              ))}
            </View>
          </>
        ) : null}

        {data && data.notes.length > 0 ? (
          <Text variant="label" tone="muted">
            {t('oracle.searchedFor', { notes: data.notes.join(', ') })}
          </Text>
        ) : null}

        {data?.best ? (
          <View style={styles.list}>
            <AnswerCard
              result={data.best}
              partial={data.status === 'partial'}
              onOpen={() => open(router, data.best!.kind, data.best!.ref)}
            />
            {data.others.length > 0 ? (
              <>
                <SectionHeader>{t('oracle.moreTitle')}</SectionHeader>
                {data.others.map((r) => (
                  <MoreResult
                    key={`${r.kind}:${r.ref}`}
                    result={r}
                    onOpen={() => open(router, r.kind, r.ref)}
                  />
                ))}
              </>
            ) : null}
          </View>
        ) : null}

        {data && data.status === 'none' ? (
          <>
            <EmptyState
              icon={{ ios: 'questionmark.circle', android: 'help' }}
              title={t('oracle.noneTitle')}
              message={t('oracle.noneMessage')}
            />
            {data.suggestions.length > 0 ? (
              <>
                <SectionHeader>{t('oracle.suggestionsTitle')}</SectionHeader>
                <View style={styles.chips}>
                  {data.suggestions.map((s) => (
                    <Chip
                      key={`${s.kind}:${s.ref}`}
                      label={s.name}
                      selected={false}
                      onPress={() => open(router, s.kind, s.ref)}
                    />
                  ))}
                </View>
              </>
            ) : null}
          </>
        ) : null}
      </Screen>
    </>
  );
}
