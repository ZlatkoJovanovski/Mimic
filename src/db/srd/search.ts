import { sql } from 'drizzle-orm';

import {
  buildFtsQuery,
  HIT_END,
  HIT_START,
  normalizeForRank,
} from '@/features/compendium/fts-query';

import type { SrdDb } from './repos/common';

export interface SearchHit {
  /** spell | monster | equipment | magic-item | condition | rule | feature | class | race | trait | feat | homebrew kinds */
  kind: string;
  /** Content index (SRD/Open5e) or homebrew id. */
  ref: string;
  name: string;
  /** Short excerpt with HIT_START/HIT_END markers around matches (may be empty). */
  snippet: string;
  /** bm25 rank: lower is better. Comparable across srd and homebrew results. */
  score: number;
  source: 'srd' | 'hb';
  /** One line of facts for the result (a weapon's damage and handedness, an armor's AC). */
  detail?: string;
}

export interface SearchOptions {
  kinds?: string[];
  limit?: number;
}

const DEFAULT_LIMIT = 50;

/**
 * Full-text search over bundled content. Ranking: exact name match, then name prefix, then
 * everything else, each ordered by bm25 (name matches weigh 10x body matches).
 * Returns [] for empty or unsearchable input; never throws on user text.
 */
export function searchSrd(db: SrdDb, input: string, opts: SearchOptions = {}): SearchHit[] {
  const match = buildFtsQuery(input);
  if (!match) return [];
  const limit = Math.min(Math.max(opts.limit ?? DEFAULT_LIMIT, 1), 200);
  const norm = normalizeForRank(input);
  const kindFilter =
    opts.kinds && opts.kinds.length > 0
      ? sql` AND kind IN (${sql.join(
          opts.kinds.map((k) => sql`${k}`),
          sql`, `,
        )})`
      : sql``;

  // Column order: kind, ref (unindexed), name, body. bm25 weights follow that order.
  const rows = db.all<{
    kind: string;
    ref: string;
    name: string;
    snippet: string;
    score: number;
  }>(sql`
    SELECT kind, ref, name,
           snippet(srd_search, 3, ${HIT_START}, ${HIT_END}, '…', 14) AS snippet,
           CASE WHEN lower(name) = ${norm} THEN 0
                WHEN substr(lower(name), 1, ${norm.length}) = ${norm} THEN 1
                ELSE 2 END * 1000.0
             + bm25(srd_search, 0.0, 0.0, 10.0, 1.0) AS score
    FROM srd_search
    WHERE srd_search MATCH ${match}${kindFilter}
    ORDER BY score
    LIMIT ${limit}
  `);
  return rows.map((r) => ({ ...r, source: 'srd' as const }));
}
