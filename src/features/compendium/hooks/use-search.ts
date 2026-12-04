import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { getSrdDb } from '@/db/srd/client';
import { getManyEquipment } from '@/db/srd/repos/equipment';
import { getManyMagicItems } from '@/db/srd/repos/magic-items';
import { getSpells } from '@/db/srd/repos/spells';
import { searchSrd, type SearchHit } from '@/db/srd/search';
import { getUserDb } from '@/db/user/client';
import { searchHomebrew } from '@/db/user/search';

import { perf } from '@/lib/perf';
import { buildFtsQuery } from '../fts-query';
import { equipmentBrief, excerpt, magicItemBrief, spellBrief } from '../format';
import { HOMEBREW_KINDS } from '@/domain/enums';
import { SEARCHABLE_KINDS } from '../kinds';
import { mergeHits } from '../search-all';

/** Homebrew items are one kind; the compendium splits bundled ones into equipment and magic items. */
export function homebrewKinds(kinds: string[]): string[] {
  const mapped = kinds.map((k) => (k === 'equipment' || k === 'magic-item' ? 'item' : k));
  return [...new Set(mapped)].filter((k) => (HOMEBREW_KINDS as readonly string[]).includes(k));
}

/** Adds a line of facts to equipment, spell and magic item results (damage, AC, effect, rarity). */
export function withDetails(hits: SearchHit[]): SearchHit[] {
  const srd = (kind: string) =>
    hits.filter((h) => h.source === 'srd' && h.kind === kind).map((h) => h.ref);
  const db = getSrdDb();
  const detail = new Map<string, string>();
  for (const e of getManyEquipment(db, srd('equipment')))
    detail.set(`equipment:${e.index}`, equipmentBrief(e));
  for (const s of getSpells(db, srd('spell'))) {
    const b = spellBrief(s);
    detail.set(`spell:${s.index}`, [b.effect, b.casting].filter(Boolean).join(' · '));
  }
  for (const m of getManyMagicItems(db, srd('magic-item')))
    detail.set(
      `magic-item:${m.index}`,
      [magicItemBrief(m), excerpt(m.desc, 90)].filter(Boolean).join(' — '),
    );
  return hits.map((h) => {
    const d = h.source === 'srd' ? detail.get(`${h.kind}:${h.ref}`) : undefined;
    return d ? { ...h, detail: d } : h;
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
      return withDetails(hits);
    },
  });
}
