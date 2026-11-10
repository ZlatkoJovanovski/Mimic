import { sql } from 'drizzle-orm';

import type { SearchHit, SearchOptions } from '@/db/srd/search';
import {
  buildFtsQuery,
  HIT_END,
  HIT_START,
  normalizeForRank,
} from '@/features/compendium/fts-query';

import type { UserDb } from './repos/common';

/** Full-text search over the user's homebrew content. Soft-deleted rows are excluded. */
export function searchHomebrew(db: UserDb, input: string, opts: SearchOptions = {}): SearchHit[] {
  const match = buildFtsQuery(input);
  if (!match) return [];
  const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200);
  const norm = normalizeForRank(input);
  const kindFilter =
    opts.kinds && opts.kinds.length > 0
      ? sql` AND s.kind IN (${sql.join(
          opts.kinds.map((k) => sql`${k}`),
          sql`, `,
        )})`
      : sql``;

  // Column order: hb_id, kind (unindexed), name, body.
  const rows = db.all<{
    kind: string;
    ref: string;
    name: string;
    snippet: string;
    score: number;
  }>(sql`
    SELECT s.kind AS kind, s.hb_id AS ref, s.name AS name,
           snippet(homebrew_search, 3, ${HIT_START}, ${HIT_END}, '…', 14) AS snippet,
           CASE WHEN lower(s.name) = ${norm} THEN 0
                WHEN substr(lower(s.name), 1, ${norm.length}) = ${norm} THEN 1
                ELSE 2 END * 1000.0
             + bm25(homebrew_search, 0.0, 0.0, 10.0, 1.0) AS score
    FROM homebrew_search AS s
    JOIN homebrew AS h ON h.id = s.hb_id
    WHERE homebrew_search MATCH ${match} AND h.deleted_at IS NULL${kindFilter}
    ORDER BY score
    LIMIT ${limit}
  `);
  return rows.map((r) => ({ ...r, source: 'hb' as const }));
}
