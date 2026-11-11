import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { getSrdDb } from '@/db/srd/client';
import { searchSrd, type SearchHit } from '@/db/srd/search';
import { getUserDb } from '@/db/user/client';
import { searchHomebrew } from '@/db/user/search';

import { buildFtsQuery } from '../fts-query';
import { HOMEBREW_KINDS } from '@/domain/enums';
import { SEARCHABLE_KINDS } from '../kinds';
import { mergeHits } from '../search-all';

/** Homebrew items are one kind; the compendium splits bundled ones into equipment and magic items. */
export function homebrewKinds(kinds: string[]): string[] {
  const mapped = kinds.map((k) => (k === 'equipment' || k === 'magic-item' ? 'item' : k));
  return [...new Set(mapped)].filter((k) => (HOMEBREW_KINDS as readonly string[]).includes(k));
}

/** Search bundled content and the user's homebrew. Disabled for empty or unsearchable input. */
export function useSearch(query: string, kinds: string[] = SEARCHABLE_KINDS) {
  const searchable = buildFtsQuery(query) !== null;
  return useQuery<SearchHit[]>({
    queryKey: ['search', query, kinds],
    enabled: searchable,
    placeholderData: keepPreviousData,
    queryFn: () => {
      const t0 = Date.now();
      const hits = mergeHits([
        searchSrd(getSrdDb(), query, { kinds }),
        searchHomebrew(getUserDb(), query, { kinds: homebrewKinds(kinds) }),
      ]);
      if (__DEV__)
        console.log(`[search] "${query}" -> ${hits.length} hits in ${Date.now() - t0} ms`);
      return hits;
    },
  });
}
