import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { getSrdDb } from '@/db/srd/client';
import { getManyEquipment } from '@/db/srd/repos/equipment';
import { searchSrd, type SearchHit } from '@/db/srd/search';
import { getUserDb } from '@/db/user/client';
import { searchHomebrew } from '@/db/user/search';

import { perf } from '@/lib/perf';
import { buildFtsQuery } from '../fts-query';
import { equipmentBrief } from '../format';
import { HOMEBREW_KINDS } from '@/domain/enums';
import { SEARCHABLE_KINDS } from '../kinds';
import { mergeHits } from '../search-all';

/** Homebrew items are one kind; the compendium splits bundled ones into equipment and magic items. */
export function homebrewKinds(kinds: string[]): string[] {
  const mapped = kinds.map((k) => (k === 'equipment' || k === 'magic-item' ? 'item' : k));
  return [...new Set(mapped)].filter((k) => (HOMEBREW_KINDS as readonly string[]).includes(k));
}

/** Adds a line of facts (damage die, two-handed, AC) to equipment results. */
export function withEquipmentDetails(hits: SearchHit[]): SearchHit[] {
  const refs = hits.filter((h) => h.source === 'srd' && h.kind === 'equipment').map((h) => h.ref);
  if (refs.length === 0) return hits;
  const brief = new Map(
    getManyEquipment(getSrdDb(), refs).map((e) => [e.index, equipmentBrief(e)]),
  );
  return hits.map((h) => {
    const detail = h.source === 'srd' && h.kind === 'equipment' ? brief.get(h.ref) : undefined;
    return detail ? { ...h, detail } : h;
  });
}

/** Search bundled content and the user's homebrew. Disabled for empty or unsearchable input. */
export function useSearch(query: string, kinds: string[] = SEARCHABLE_KINDS) {
  const searchable = buildFtsQuery(query) !== null;
  return useQuery<SearchHit[]>({
    queryKey: ['search', query, kinds],
    enabled: searchable,
    placeholderData: keepPreviousData,
    queryFn: () => {
      const hits = perf.time('search', () =>
        mergeHits([
          searchSrd(getSrdDb(), query, { kinds }),
          searchHomebrew(getUserDb(), query, { kinds: homebrewKinds(kinds) }),
        ]),
      );
      return withEquipmentDetails(hits);
    },
  });
}
