import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { preMigrationBackup, startAutoBackup } from '@/features/backup/runner';
import { useT } from '@/i18n';
import { perf } from '@/lib/perf';
import { useTheme } from '@/theme/use-theme';

import { describeDiagnostics, readDiagnostics } from './diagnostics';
import { initSrd } from './srd/client';
import { initUserDb } from './user/client';

void SplashScreen.preventAutoHideAsync();

type State = { status: 'loading' } | { status: 'ready' } | { status: 'error'; message: string };

/**
 * Opens both databases (importing/upgrading the SRD asset and migrating the user DB) before
 * rendering the app. Keeps the splash screen up while loading and shows a retry screen on failure.
 */
export function DatabaseGate({ children }: { children: ReactNode }) {
  const t = useT();
  const theme = useTheme();
  const [state, setState] = useState<State>({ status: 'loading' });

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await perf.timeAsync('startup: rules library', initSrd);
        await perf.timeAsync('startup: user database', () =>
          initUserDb({ beforeMigrate: preMigrationBackup }),
        );
        // Milliseconds since the JavaScript started: the part of a cold start we control.
        perf.record('startup: JS start to data ready', globalThis.performance?.now?.() ?? 0);
        if (__DEV__) console.log('[db]', describeDiagnostics(readDiagnostics()));
        if (!cancelled) setState({ status: 'ready' });
      } catch (e) {
        console.error('[db] startup failed', e);
        if (!cancelled) {
          setState({ status: 'error', message: e instanceof Error ? e.message : String(e) });
        }
      } finally {
        void SplashScreen.hideAsync();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  // Once the data is open, save a daily backup in the background.
  const ready = state.status === 'ready';
  useEffect(() => (ready ? startAutoBackup() : undefined), [ready]);

  if (state.status === 'ready') return <>{children}</>;

  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: theme.space.lg,
        padding: theme.space.xl,
        backgroundColor: theme.colors.surface,
      }}
    >
      {state.status === 'loading' ? (
        <>
          <ActivityIndicator color={theme.colors.primary} size="large" />
          <Text tone="muted">{t('db.loading')}</Text>
        </>
      ) : (
        <>
          <Text variant="title" accessibilityRole="header">
            {t('db.errorTitle')}
          </Text>
          <Text tone="muted">{state.message}</Text>
          <Button
            label={t('db.retry')}
            onPress={() => {
              setState({ status: 'loading' });
              setAttempt((a) => a + 1);
            }}
          />
        </>
      )}
    </View>
  );
}
