import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import '@/i18n';
import { DatabaseGate } from '@/db/DatabaseGate';
import { DiceStage } from '@/features/dice/components/DiceStage';
import { installIdGenerator } from '@/lib/install-id-generator';
import { queryClient } from '@/lib/query-client';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { perf } from '@/lib/perf';
import { useTheme } from '@/theme/use-theme';

installIdGenerator();
// Timings are recorded (and printed) in development builds only.
perf.enable(__DEV__, { log: __DEV__ });

function ThemedStack() {
  const theme = useTheme();
  return (
    <>
      <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        {/* developer-only screen */}
        <Stack.Screen
          name="dev/perf"
          // i18n-ignore
          options={{ headerShown: true, title: 'Performance' }}
        />
        <Stack.Screen
          name="dev/ui"
          // i18n-ignore
          options={{ headerShown: true, title: 'UI kit' }}
        />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        <DatabaseGate>
          <QueryClientProvider client={queryClient}>
            <ThemedStack />
            <DiceStage />
          </QueryClientProvider>
        </DatabaseGate>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
