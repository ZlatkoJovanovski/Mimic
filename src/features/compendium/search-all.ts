import type { SearchHit } from '@/db/srd/search';

/** Merge result lists by bm25 score (lower is better), keeping at most `limit` hits. Pure. */
export function mergeHits(lists: SearchHit[][], limit = 50): SearchHit[] {
  return lists
    .flat()
    .sort((a, b) => a.score - b.score || a.name.localeCompare(b.name))
    .slice(0, limit);
}
