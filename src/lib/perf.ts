/**
 * Small timing helper for the performance pass. It only records while it is switched on (always in
 * development builds, off in release builds), keeps the last 200 samples per label and reports
 * the median (p50), p95 and maximum.
 */

const KEEP = 200;

export interface PerfStats {
  label: string;
  count: number;
  p50: number;
  p95: number;
  max: number;
  last: number;
}

declare const __DEV__: boolean | undefined;

const now = (): number => {
  const p = (globalThis as { performance?: { now?: () => number } }).performance;
  return p?.now ? p.now() : Date.now();
};

const samples = new Map<string, number[]>();
let enabled = typeof __DEV__ !== 'undefined' ? __DEV__ : false;
let logEach = false;

/** Nearest-rank percentile of an ascending list (p between 0 and 100). */
export function percentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return 0;
  const rank = Math.ceil((p / 100) * sorted.length);
  return sorted[Math.min(sorted.length - 1, Math.max(0, rank - 1))]!;
}

export function summarize(label: string, values: readonly number[]): PerfStats {
  const sorted = [...values].sort((a, b) => a - b);
  return {
    label,
    count: sorted.length,
    p50: percentile(sorted, 50),
    p95: percentile(sorted, 95),
    max: sorted[sorted.length - 1] ?? 0,
    last: values[values.length - 1] ?? 0,
  };
}

export const perf = {
  enable(on: boolean, options: { log?: boolean } = {}): void {
    enabled = on;
    logEach = options.log ?? false;
  },
  get enabled(): boolean {
    return enabled;
  },

  /** Add one measurement in milliseconds. */
  record(label: string, ms: number): void {
    if (!enabled) return;
    const list = samples.get(label) ?? [];
    list.push(ms);
    if (list.length > KEEP) list.shift();
    samples.set(label, list);
    if (logEach) console.log(`[perf] ${label} ${ms.toFixed(1)} ms`);
  },

  /** Run `fn`, record how long it took, return its result. */
  time<T>(label: string, fn: () => T): T {
    if (!enabled) return fn();
    const t0 = now();
    try {
      return fn();
    } finally {
      perf.record(label, now() - t0);
    }
  },

  async timeAsync<T>(label: string, fn: () => Promise<T>): Promise<T> {
    if (!enabled) return fn();
    const t0 = now();
    try {
      return await fn();
    } finally {
      perf.record(label, now() - t0);
    }
  },

  stats(): PerfStats[] {
    return [...samples.entries()]
      .map(([label, v]) => summarize(label, v))
      .sort((a, b) => b.p95 - a.p95);
  },

  reset(): void {
    samples.clear();
  },

  /** A plain-text table of the recorded timings. */
  report(): string {
    const rows = perf.stats();
    if (rows.length === 0) return 'No timings recorded yet.';
    const f = (n: number) => n.toFixed(1).padStart(8);
    return [
      'label'.padEnd(28) +
        'count'.padStart(7) +
        'p50'.padStart(9) +
        'p95'.padStart(9) +
        'max'.padStart(9),
      ...rows.map(
        (r) => r.label.padEnd(28) + String(r.count).padStart(7) + f(r.p50) + f(r.p95) + f(r.max),
      ),
    ].join('\n');
  },
};
