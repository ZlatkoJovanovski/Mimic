import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { getSrdDb } from '@/db/srd/client';
import { getClass, listClasses } from '@/db/srd/repos/classes';
import { getCondition, listConditions } from '@/db/srd/repos/conditions';
import { getEquipment, listEquipment, listEquipmentCategories } from '@/db/srd/repos/equipment';
import { getFeature, listFeatures } from '@/db/srd/repos/features';
import { getMagicItem, listMagicItems } from '@/db/srd/repos/magic-items';
import { getMonster, listMonsters } from '@/db/srd/repos/monsters';
import { getFeat, getRace, getTraits, listFeats, listRaces } from '@/db/srd/repos/races';
import { getRuleSection, listRuleSections } from '@/db/srd/repos/rules';
import { getSpell, listSpells } from '@/db/srd/repos/spells';

import type { CompendiumKind } from '../kinds';
import type { SimpleFilterState, SpellFilterState, MonsterFilterState } from '../filters';
import { toEquipmentFilter, toMagicItemFilter, toMonsterFilter, toSpellFilter } from '../filters';

/** SRD content never changes while the app runs. */
const forever = { staleTime: Infinity, gcTime: 10 * 60 * 1000 } as const;
const PAGE = 60;

interface Page<T> {
  rows: T[];
  next: number | null;
}

/** Infinite list: fetches PAGE rows at a time so long lists (2,000+ monsters) stay responsive. */
function usePaged<T>(key: readonly unknown[], load: (limit: number, offset: number) => T[]) {
  return useInfiniteQuery<Page<T>, Error, { pages: Page<T>[] }, readonly unknown[], number>({
    queryKey: key,
    initialPageParam: 0,
    queryFn: ({ pageParam }) => {
      const rows = load(PAGE, pageParam);
      return { rows, next: rows.length === PAGE ? pageParam + PAGE : null };
    },
    getNextPageParam: (last) => last.next,
    ...forever,
  });
}

export const useSpellList = (f: SpellFilterState) =>
  usePaged(['srd', 'list', 'spells', f], (limit, offset) =>
    listSpells(getSrdDb(), toSpellFilter(f), { limit, offset }),
  );

export const useMonsterList = (f: MonsterFilterState) =>
  usePaged(['srd', 'list', 'monsters', f], (limit, offset) =>
    listMonsters(getSrdDb(), toMonsterFilter(f), { limit, offset }),
  );

export const useEquipmentList = (f: SimpleFilterState) =>
  usePaged(['srd', 'list', 'equipment', f], (limit, offset) =>
    listEquipment(getSrdDb(), toEquipmentFilter(f), { limit, offset }),
  );

export const useMagicItemList = (f: SimpleFilterState) =>
  usePaged(['srd', 'list', 'magic-items', f], (limit, offset) =>
    listMagicItems(getSrdDb(), toMagicItemFilter(f), { limit, offset }),
  );

export const useEquipmentCategories = () =>
  useQuery({
    queryKey: ['srd', 'equipment-categories'],
    queryFn: () => listEquipmentCategories(getSrdDb()),
    ...forever,
  });

/** Small fixed lists (classes, races, conditions, rules, feats) load in one go. */
export const useSimpleList = (
  kind: 'classes' | 'races' | 'conditions' | 'rules' | 'feats' | 'features',
) =>
  useQuery({
    queryKey: ['srd', 'simple-list', kind],
    queryFn: (): { index: string; name: string; subtitle?: string }[] => {
      const db = getSrdDb();
      switch (kind) {
        case 'classes':
          return listClasses(db).map((c) => ({
            index: c.index,
            name: c.name,
            subtitle: `d${c.hitDie} hit die`,
          }));
        case 'races':
          return listRaces(db).map((r) => ({
            index: r.index,
            name: r.name,
            subtitle: `${r.size}, speed ${r.speed}`,
          }));
        case 'conditions':
          return listConditions(db).map((c) => ({ index: c.index, name: c.name }));
        case 'rules':
          return listRuleSections(db).map((r) => ({ index: r.index, name: r.name }));
        case 'feats':
          return listFeats(db).map((f) => ({ index: f.index, name: f.name }));
        case 'features':
          return listFeatures(db).map((f) => ({
            index: f.index,
            name: f.name,
            subtitle: f.classIndex ? `${f.classIndex} ${f.level ?? ''}`.trim() : undefined,
          }));
      }
    },
    ...forever,
  });

/** One entity of any kind. Returns null when the index no longer exists. */
export function useEntity(kind: CompendiumKind, ref: string) {
  return useQuery({
    queryKey: ['srd', 'entity', kind, ref],
    queryFn: () => {
      const db = getSrdDb();
      switch (kind) {
        case 'spells':
          return { kind, row: getSpell(db, ref) ?? null } as const;
        case 'monsters':
          return { kind, row: getMonster(db, ref) ?? null } as const;
        case 'equipment':
          return { kind, row: getEquipment(db, ref) ?? null } as const;
        case 'magic-items':
          return { kind, row: getMagicItem(db, ref) ?? null } as const;
        case 'classes':
          return { kind, row: getClass(db, ref) ?? null } as const;
        case 'races': {
          const race = getRace(db, ref) ?? null;
          return { kind, row: race, traits: race ? getTraits(db, race.traitIndexes) : [] } as const;
        }
        case 'conditions':
          return { kind, row: getCondition(db, ref) ?? null } as const;
        case 'rules':
          return { kind, row: getRuleSection(db, ref) ?? null } as const;
        case 'feats':
          return { kind, row: getFeat(db, ref) ?? null } as const;
        case 'features':
          return { kind, row: getFeature(db, ref) ?? null } as const;
      }
    },
    ...forever,
  });
}
