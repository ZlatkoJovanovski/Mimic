/** @jest-environment node */
import { createCharacter } from '@/db/user/repos/characters';
import { createTestUserDb } from '@/test/db';
import { createTestSrdDb } from '@/test/srd-db';

import { bench, runSrdBenchmarks, runUserBenchmarks, toMarkdown } from './benchmark';

const srd = createTestSrdDb();
afterAll(srd.close);

describe('benchmark helpers', () => {
  it('times a function and reports ordered percentiles', () => {
    let calls = 0;
    const row = bench('x', 10, () => calls++, 2);
    expect(calls).toBe(12); // two warm-up runs and ten timed runs
    expect(row).toMatchObject({ label: 'x', count: 10 });
    expect(row.p50).toBeLessThanOrEqual(row.p95);
    expect(row.p95).toBeLessThanOrEqual(row.max);
  });

  it('formats a Markdown table', () => {
    const md = toMarkdown([{ label: 'a', count: 3, p50: 1.234, p95: 2, max: 3 }]);
    expect(md.split('\n')).toEqual([
      '| What | runs | p50 (ms) | p95 (ms) | max (ms) |',
      '| --- | ---: | ---: | ---: | ---: |',
      '| a | 3 | 1.23 | 2.00 | 3.00 |',
    ]);
  });
});

describe('the benchmarks themselves', () => {
  it('run against the real rules library and return a row for each', () => {
    const rows = runSrdBenchmarks(srd.db, 3);
    expect(rows.map((r) => r.label)).toEqual(
      expect.arrayContaining([
        'search (full-text)',
        'derive sheet (no queries)',
        'lookups + derive (sheet open)',
      ]),
    );
    for (const r of rows) {
      expect(r.count).toBeGreaterThan(0);
      expect(r.p50).toBeGreaterThanOrEqual(0);
    }
  });

  it('measure the character screens, and return nothing without characters', () => {
    const user = createTestUserDb();
    expect(runUserBenchmarks(user.db, srd.db, 3)).toEqual([]);
    for (const name of ['A', 'B']) {
      createCharacter(user.db, {
        name,
        raceRef: 'srd:human',
        classes: [{ classRef: 'srd:wizard', level: 3 }],
        abilities: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 },
      } as never);
    }
    const rows = runUserBenchmarks(user.db, srd.db, 3);
    expect(rows.map((r) => r.label)).toEqual(
      expect.arrayContaining([
        'open one sheet (load + derive)',
        'character list (2 characters)',
        'spells tab data',
      ]),
    );
    user.sqlite.close();
  });
});
