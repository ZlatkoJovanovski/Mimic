/** Developer-only screen: timings recorded while using the app, and the benchmark on this device. */
import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { getSrdDb } from '@/db/srd/client';
import { getUserDb } from '@/db/user/client';
import { runSrdBenchmarks, runUserBenchmarks, toMarkdown } from '@/features/perf/benchmark';
import { perf } from '@/lib/perf';

export default function PerfScreen() {
  const [recorded, setRecorded] = useState(() => perf.report());
  const [bench, setBench] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  const run = () => {
    setRunning(true);
    // Let the button repaint before the benchmark blocks the JavaScript thread.
    setTimeout(() => {
      const rows = [...runSrdBenchmarks(getSrdDb()), ...runUserBenchmarks(getUserDb(), getSrdDb())];
      setBench(toMarkdown(rows));
      setRunning(false);
    }, 50);
  };

  return (
    <Screen>
      <Text variant="title">Recorded while using the app</Text>
      <Text variant="mono" selectable>
        {recorded}
      </Text>
      <Button label="Refresh" variant="secondary" onPress={() => setRecorded(perf.report())} />
      <Button
        label="Clear"
        variant="secondary"
        onPress={() => {
          perf.reset();
          setRecorded(perf.report());
        }}
      />

      <Text variant="title">Benchmark on this device</Text>
      <Text tone="muted">
        Runs search, library queries and sheet loading many times and shows p50 / p95 in
        milliseconds. Characters you have created are included. Close other apps first.
      </Text>
      <Button label={running ? 'Running…' : 'Run benchmark'} disabled={running} onPress={run} />
      {bench ? (
        <Text variant="mono" selectable>
          {bench}
        </Text>
      ) : null}
    </Screen>
  );
}
