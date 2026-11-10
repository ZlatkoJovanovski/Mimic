import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getSrdDb } from '@/db/srd/client';
import { getClass, listClasses } from '@/db/srd/repos/classes';
import { listLanguages } from '@/db/srd/repos/conditions';
import { getRace, getTraits, listBackgrounds, listRaces } from '@/db/srd/repos/races';
import { getUserDb } from '@/db/user/client';
import { characterKeys } from '@/features/characters/keys';
import { contentIndex } from '@/features/sheet/snapshot';
import { CLASS_ABILITY_PRIORITY } from '@/rules/quick-build';

import { commitDraft } from '../commit';
import type { ClassCreationData, CreationDraft, RaceCreationData } from '../draft';
import {
  armorCategoryLookup,
  loadBackgroundCreationData,
  loadClassCreationData,
  loadClassSpellOptions,
  loadRaceCreationData,
  type BackgroundCreationData,
} from '../load-data';

const forever = { staleTime: Infinity, gcTime: 10 * 60 * 1000 } as const;
const upper = (a: string) => a.toUpperCase();

export interface OptionRow {
  index: string;
  name: string;
  subtitle: string;
}

export const useRaceOptions = () =>
  useQuery({
    queryKey: ['creation', 'races'],
    queryFn: (): OptionRow[] =>
      listRaces(getSrdDb()).map((r) => ({
        index: r.index,
        name: r.name,
        subtitle: [
          `${r.size}, speed ${r.speed} ft.`,
          r.abilityBonuses.map((b) => `${upper(b.ability)} +${b.bonus}`).join(', '),
        ]
          .filter(Boolean)
          .join(' · '),
      })),
    ...forever,
  });

export const useClassOptions = () =>
  useQuery({
    queryKey: ['creation', 'classes'],
    queryFn: (): OptionRow[] =>
      listClasses(getSrdDb()).map((c) => ({
        index: c.index,
        name: c.name,
        subtitle: [
          `d${c.hitDie} hit die`,
          (CLASS_ABILITY_PRIORITY[c.index] ?? []).slice(0, 2).map(upper).join(' / '),
          c.spellcastingAbility ? 'spellcaster' : '',
        ]
          .filter(Boolean)
          .join(' · '),
      })),
    ...forever,
  });

export const useClassCreation = (classRef: string | null) =>
  useQuery<ClassCreationData | null>({
    queryKey: ['creation', 'class', classRef],
    enabled: !!classRef,
    queryFn: () => loadClassCreationData(getSrdDb(), contentIndex(classRef) ?? ''),
    ...forever,
  });

export const useRaceCreation = (raceRef: string | null) =>
  useQuery<RaceCreationData | null>({
    queryKey: ['creation', 'race', raceRef],
    enabled: !!raceRef,
    queryFn: () => loadRaceCreationData(getSrdDb(), contentIndex(raceRef) ?? ''),
    ...forever,
  });

/** Racial traits (name and text) for the race screen. */
export const useRaceTraits = (raceRef: string | null) =>
  useQuery({
    queryKey: ['creation', 'race-traits', raceRef],
    enabled: !!raceRef,
    queryFn: () => {
      const race = getRace(getSrdDb(), contentIndex(raceRef) ?? '');
      return race
        ? getTraits(getSrdDb(), race.traitIndexes).map((t) => ({ name: t.name, desc: t.desc }))
        : [];
    },
    ...forever,
  });

/** Class details for the class screen: saves and proficiencies. */
export const useClassDetail = (classRef: string | null) =>
  useQuery({
    queryKey: ['creation', 'class-detail', classRef],
    enabled: !!classRef,
    queryFn: () => getClass(getSrdDb(), contentIndex(classRef) ?? '') ?? null,
    ...forever,
  });

/** Save the finished draft as a character. Resolves with the new character's id. */
export function useCommitDraft() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({
      draft,
      cls,
      race,
    }: {
      draft: CreationDraft;
      cls: ClassCreationData;
      race: RaceCreationData;
    }) =>
      commitDraft(getUserDb(), getSrdDb(), draft, {
        cls,
        race,
        armorCategory: armorCategoryLookup(getSrdDb()),
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: characterKeys.all }),
  });
}

export const useBackgroundOptions = () =>
  useQuery({
    queryKey: ['creation', 'backgrounds'],
    queryFn: () => listBackgrounds(getSrdDb()).map((b) => ({ index: b.index, name: b.name })),
    ...forever,
  });

export const useBackgroundCreation = (backgroundRef: string | null) =>
  useQuery<BackgroundCreationData | null>({
    queryKey: ['creation', 'background', backgroundRef],
    enabled: !!backgroundRef,
    queryFn: () => loadBackgroundCreationData(getSrdDb(), contentIndex(backgroundRef) ?? ''),
    ...forever,
  });

export const useLanguageOptions = () =>
  useQuery({
    queryKey: ['creation', 'languages'],
    queryFn: () =>
      listLanguages(getSrdDb())
        .filter((l) => l.index !== 'common')
        .map((l) => ({ ref: l.index, label: l.name })),
    ...forever,
  });

export const useClassSpellOptions = (classRef: string | null) =>
  useQuery({
    queryKey: ['creation', 'class-spells', classRef],
    enabled: !!classRef,
    queryFn: () => loadClassSpellOptions(getSrdDb(), contentIndex(classRef) ?? ''),
    ...forever,
  });
