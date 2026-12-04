import { sql } from 'drizzle-orm';

import type { SrdDb } from './repos/common';

export interface PassageHit {
  kind: string;
  ref: string;
  source: 'srd' | 'open5e';
  part: number;
  name: string;
  body: string;
  /** bm25: lower is better. */
  rank: number;
}

export interface PassageSearchOptions {
  limit?: number;
  /** Also search the other open-licensed books (default: the SRD 5.1 only). */
  otherBooks?: boolean;
}

/**
 * Search the chunked rules text with a ready-made FTS5 expression (see ftsExpression). Name matches
 * weigh 8 times a body match. Returns [] when the expression is not valid, never throws.
 */
export function searchPassages(
  db: SrdDb,
  match: string,
  opts: PassageSearchOptions = {},
): PassageHit[] {
  const limit = Math.min(Math.max(opts.limit ?? 40, 1), 200);
  const source = opts.otherBooks ? sql`` : sql` AND source = 'srd'`;
  try {
    // Column order: kind, ref, source, part, name, body.
    return db.all<PassageHit>(sql`
      SELECT kind, ref, source, part, name, body,
             bm25(srd_passages, 0.0, 0.0, 0.0, 0.0, 8.0, 1.0) AS rank
      FROM srd_passages
      WHERE srd_passages MATCH ${match}${source}
      ORDER BY rank
      LIMIT ${limit}
    `);
  } catch {
    return [];
  }
}
