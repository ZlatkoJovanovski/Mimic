/**
 * Benchmarks for the things that make the app feel slow or fast: search, rules library queries,
 * loading and deriving a character sheet. The same code runs on the computer (scripts/perf.ts)
 * and on the phone (the developer "Performance" screen), so the numbers can be compared.
 */
import type { SrdDb } from '@/db/srd/repos/common';
import { listMonsters } from '@/db/srd/repos/monsters';
import { listSpells } from '@/db/srd/repos/spells';
import { searchSrd } from '@/db/srd/search';
import type { UserDb } from '@/db/user/repos/common';
import { getAggregate, getAggregates, listCharacters } from '@/db/user/repos/characters';
import { loadRulesLookups } from '@/features/sheet/rules-lookups';
import { snapshotFromAggregate } from '@/features/sheet/snapshot';
import { loadInventory } from '@/features/inventory/inventory-data';
import { loadRestData } from '@/features/rest/rest-data';
import { loadSpellcasting } from '@/features/spells/spellcasting-data';
import { deriveCharacter } from '@/rules/character/derive';
import type { CharacterSnapshot } from '@/rules/character/types';

import { percentile } from '@/lib/perf';

export interface BenchRow {
  label: string;
  count: number;
  p50: number;
  p95: number;
  max: number;
}

const clock = (): number => {
  const p = (globalThis as { performance?: { now?: () => number } }).performance;
  return p?.now ? p.now() : Date.now();
};

/** Run `fn` a few times to warm up, then `iterations` times, timing each run. */
export function bench(
  label: string,
  iterations: number,
  fn: (i: number) => unknown,
  warmup = 3,
): BenchRow {
  for (let i = 0; i < warmup; i++) fn(i);
  const times: number[] = [];
  for (let i = 0; i < iterations; i++) {
    const t0 = clock();
    fn(i);
    times.push(clock() - t0);
  }
  times.sort((a, b) => a - b);
  return {
    label,
    count: times.length,
    p50: percentile(times, 50),
    p95: percentile(times, 95),
    max: times[times.length - 1] ?? 0,
  };
}

/** What people type into the compendium search. */
export const SEARCH_TERMS = [
  'fireball',
  'fire',
  'goblin',
  'dragon',
  'cure wounds',
  'magic missile',
  'longsword',
  'shield',
  'invisibility',
  'ancient red dragon',
  'potion of healing',
  'fly',
  'charm',
  'prone',
  'rage',
  'spell attack',
  'bard',
  'elf',
  'a',
  'sw',
];

/** A level 5 wizard with armor: a typical sheet. */
export const BENCH_SNAPSHOT: CharacterSnapshot = {
  name: 'Benchmark',
  raceIndex: 'elf',
  subraceIndex: 'high-elf',
  backgroundIndex: null,
  customBackground: null,
  abilities: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 },
  classes: [{ classIndex: 'wizard', subclassIndex: 'evocation', level: 5, hpRolls: [] }],
  choices: {},
  proficiencies: [
    { kind: 'skill', ref: 'arcana', level: 'proficient', source: 'class' },
    { kind: 'skill', ref: 'history', level: 'proficient', source: 'class' },
  ],
  modifiers: [],
  inventory: [
    {
      itemIndex: 'dagger',
      name: 'Dagger',
      quantity: 1,
      weightEach: null,
      equipped: true,
      attuned: false,
    },
    {
      itemIndex: 'backpack',
      name: 'Backpack',
      quantity: 1,
      weightEach: null,
      equipped: false,
      attuned: false,
    },
  ],
  coins: { cp: 0, sp: 0, ep: 0, gp: 25, pp: 0 },
  hp: { current: 20, temp: 0, maxOverride: null },
  xp: 6500,
  settings: { encumbranceVariant: 'standard', coinWeight: false },
};

/** Queries against the bundled rules library. */
export function runSrdBenchmarks(srd: SrdDb, iterations = 60): BenchRow[] {
  const rows: BenchRow[] = [];
  rows.push(
    bench('search (full-text)', iterations, (i) =>
      searchSrd(srd, SEARCH_TERMS[i % SEARCH_TERMS.length]!),
    ),
  );
  rows.push(
    bench('list wizard spells <= level 3', iterations, () =>
      listSpells(srd, { classIndex: 'wizard', maxLevel: 3 }),
    ),
  );
  rows.push(bench('list all spells', 20, () => listSpells(srd, {})));
  rows.push(
    bench('list monsters "dragon"', iterations, () =>
      listMonsters(srd, { query: 'dragon' }, { limit: 30 }),
    ),
  );
  rows.push(
    bench('list monsters (first 30)', iterations, () => listMonsters(srd, {}, { limit: 30 })),
  );
  rows.push(
    bench('rules lookups (wizard 5)', iterations, () => loadRulesLookups(srd, BENCH_SNAPSHOT)),
  );
  const lookups = loadRulesLookups(srd, BENCH_SNAPSHOT);
  rows.push(
    bench('derive sheet (no queries)', iterations * 4, () =>
      deriveCharacter(BENCH_SNAPSHOT, lookups),
    ),
  );
  rows.push(
    bench('lookups + derive (sheet open)', iterations, () =>
      deriveCharacter(BENCH_SNAPSHOT, loadRulesLookups(srd, BENCH_SNAPSHOT)),
    ),
  );
  return rows;
}

/** Everything the character sheet and list do for the characters that exist. */
export function runUserBenchmarks(user: UserDb, srd: SrdDb, iterations = 30): BenchRow[] {
  const ids = listCharacters(user).map((c) => c.id);
  if (ids.length === 0) return [];
  const settings = { encumbranceVariant: 'standard', coinWeight: false } as const;
  const rows: BenchRow[] = [];

  rows.push(
    bench('load one character (rows)', iterations, (i) => getAggregate(user, ids[i % ids.length]!)),
  );
  rows.push(
    bench('open one sheet (load + derive)', iterations, (i) => {
      const a = getAggregate(user, ids[i % ids.length]!)!;
      const snap = snapshotFromAggregate(a, settings);
      return deriveCharacter(snap, loadRulesLookups(srd, snap));
    }),
  );
  rows.push(
    bench(
      `character list (${ids.length} characters)`,
      Math.max(5, Math.floor(iterations / 3)),
      () => {
        // One batched load, then each character is derived (as the real list does).
        const all = getAggregates(user, ids);
        for (const id of ids) {
          const snap = snapshotFromAggregate(all.get(id)!, settings);
          deriveCharacter(snap, loadRulesLookups(srd, snap));
        }
      },
    ),
  );
  rows.push(
    bench('spells tab data', iterations, (i) => {
      const a = getAggregate(user, ids[i % ids.length]!)!;
      const snap = snapshotFromAggregate(a, settings);
      const sheet = deriveCharacter(snap, loadRulesLookups(srd, snap));
      return loadSpellcasting(srd, { aggregate: a, snapshot: snap, sheet }, user);
    }),
  );
  rows.push(
    bench('inventory tab data', iterations, (i) =>
      loadInventory(srd, getAggregate(user, ids[i % ids.length]!)!, user),
    ),
  );
  rows.push(
    bench('rest data', iterations, (i) => {
      const a = getAggregate(user, ids[i % ids.length]!)!;
      const snap = snapshotFromAggregate(a, settings);
      const sheet = deriveCharacter(snap, loadRulesLookups(srd, snap));
      return loadRestData(srd, { aggregate: a, snapshot: snap, sheet });
    }),
  );
  return rows;
}

/** A plain Markdown table. */
export function toMarkdown(rows: readonly BenchRow[]): string {
  const f = (n: number) => n.toFixed(2);
  return [
    '| What | runs | p50 (ms) | p95 (ms) | max (ms) |',
    '| --- | ---: | ---: | ---: | ---: |',
    ...rows.map((r) => `| ${r.label} | ${r.count} | ${f(r.p50)} | ${f(r.p95)} | ${f(r.max)} |`),
  ].join('\n');
}
