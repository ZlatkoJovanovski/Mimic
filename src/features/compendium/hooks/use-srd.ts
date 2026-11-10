import { useQuery } from '@tanstack/react-query';

import { getSrdDb } from '@/db/srd/client';
import { listClasses } from '@/db/srd/repos/classes';
import { listConditions } from '@/db/srd/repos/conditions';
import { getSpell, listSpells, type SpellFilter } from '@/db/srd/repos/spells';

/** SRD content never changes while the app runs, so it is cached forever. */
const srdQuery = { staleTime: Infinity, gcTime: Infinity } as const;

export const srdKeys = {
  all: ['srd'] as const,
  spells: (filter: SpellFilter) => [...srdKeys.all, 'spells', filter] as const,
  spell: (index: string) => [...srdKeys.all, 'spell', index] as const,
  classes: () => [...srdKeys.all, 'classes'] as const,
  conditions: () => [...srdKeys.all, 'conditions'] as const,
};

export const useSpells = (filter: SpellFilter = {}) =>
  useQuery({
    queryKey: srdKeys.spells(filter),
    queryFn: () => listSpells(getSrdDb(), filter),
    ...srdQuery,
  });

export const useSpell = (index: string) =>
  useQuery({
    queryKey: srdKeys.spell(index),
    queryFn: () => getSpell(getSrdDb(), index) ?? null,
    ...srdQuery,
  });

export const useClasses = () =>
  useQuery({ queryKey: srdKeys.classes(), queryFn: () => listClasses(getSrdDb()), ...srdQuery });

export const useConditions = () =>
  useQuery({
    queryKey: srdKeys.conditions(),
    queryFn: () => listConditions(getSrdDb()),
    ...srdQuery,
  });
