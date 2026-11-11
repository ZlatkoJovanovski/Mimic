import { perf, percentile, summarize } from './perf';

beforeEach(() => {
  perf.reset();
  perf.enable(true);
});
afterAll(() => perf.enable(false));

describe('percentile', () => {
  it('uses the nearest rank', () => {
    const v = Array.from({ length: 100 }, (_, i) => i + 1);
    expect(percentile(v, 50)).toBe(50);
    expect(percentile(v, 95)).toBe(95);
    expect(percentile(v, 100)).toBe(100);
    expect(percentile(v, 0)).toBe(1);
    expect(percentile([7], 95)).toBe(7);
    expect(percentile([], 50)).toBe(0);
  });
});

describe('summarize', () => {
  it('gives count, p50, p95, max and the last value (in recording order)', () => {
    const s = summarize('x', [5, 1, 9, 3, 7]);
    expect(s).toEqual({ label: 'x', count: 5, p50: 5, p95: 9, max: 9, last: 7 });
  });
});

describe('perf', () => {
  it('records timings of a function and returns its result', () => {
    const result = perf.time('work', () => 42);
    expect(result).toBe(42);
    expect(perf.stats()).toHaveLength(1);
    expect(perf.stats()[0]).toMatchObject({ label: 'work', count: 1 });
    expect(perf.stats()[0]!.p50).toBeGreaterThanOrEqual(0);
  });

  it('still records when the function throws, and rethrows', () => {
    expect(() =>
      perf.time('boom', () => {
        throw new Error('x');
      }),
    ).toThrow('x');
    expect(perf.stats()[0]!.count).toBe(1);
  });

  it('records async work', async () => {
    const v = await perf.timeAsync('later', async () => 'done');
    expect(v).toBe('done');
    expect(perf.stats()[0]).toMatchObject({ label: 'later', count: 1 });
  });

  it('does nothing while switched off', () => {
    perf.enable(false);
    expect(perf.time('off', () => 1)).toBe(1);
    perf.record('off', 5);
    expect(perf.stats()).toEqual([]);
  });

  it('keeps only the last 200 samples per label', () => {
    for (let i = 0; i < 250; i++) perf.record('many', i);
    const s = perf.stats()[0]!;
    expect(s.count).toBe(200);
    expect(s.max).toBe(249);
    expect(s.p50).toBeGreaterThan(100);
  });

  it('orders the report by p95 and has a row per label', () => {
    perf.record('fast', 1);
    perf.record('slow', 90);
    const lines = perf.report().split('\n');
    expect(lines[0]).toContain('p95');
    expect(lines[1]).toContain('slow');
    expect(lines[2]).toContain('fast');
    perf.reset();
    expect(perf.report()).toBe('No timings recorded yet.');
  });

  it('logs each timing when asked', () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    perf.enable(true, { log: true });
    perf.record('logged', 12.34);
    expect(log).toHaveBeenCalledWith('[perf] logged 12.3 ms');
    log.mockRestore();
  });
});
