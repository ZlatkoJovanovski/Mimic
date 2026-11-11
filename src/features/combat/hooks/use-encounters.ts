import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getSrdDb } from '@/db/srd/client';
import { listMonsters } from '@/db/srd/repos/monsters';
import { getUserDb } from '@/db/user/client';
import {
  addCombatants,
  advanceTurn,
  changeHp,
  createEncounter,
  deleteEncounter,
  endEncounter,
  getEncounter,
  listEncounters,
  removeCombatant,
  startEncounter,
  updateCombatant,
  type CombatantPatch,
  type EncounterView,
  type HpChange,
  type NewCombatant,
} from '@/db/user/repos/encounters';
import { characterKeys } from '@/features/characters/keys';
import { cryptoRng } from '@/features/dice/crypto-rng';
import { rollDice } from '@/rules/dice/roll';

export const combatKeys = {
  all: ['encounters'] as const,
  list: () => [...combatKeys.all, 'list'] as const,
  detail: (id: string) => [...combatKeys.all, 'detail', id] as const,
};

export function useEncounters() {
  return useQuery({
    queryKey: combatKeys.list(),
    queryFn: () => listEncounters(getUserDb()),
  });
}

export function useEncounter(id: string) {
  return useQuery<EncounterView | null>({
    queryKey: combatKeys.detail(id),
    queryFn: () => getEncounter(getUserDb(), id) ?? null,
  });
}

export function useCreateEncounter() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (name: string) => createEncounter(getUserDb(), { name }),
    onSuccess: () => client.invalidateQueries({ queryKey: combatKeys.all }),
  });
}

export function useDeleteEncounter() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => deleteEncounter(getUserDb(), id),
    onSuccess: () => client.invalidateQueries({ queryKey: combatKeys.all }),
  });
}

/** Everything that changes one encounter. Party hit point changes also refresh the characters. */
export function useEncounterActions(encounterId: string) {
  const client = useQueryClient();
  const onSuccess = () => {
    void client.invalidateQueries({ queryKey: combatKeys.all });
    void client.invalidateQueries({ queryKey: characterKeys.all });
  };
  const db = () => getUserDb();

  const add = useMutation({
    mutationFn: async (list: NewCombatant[]) => addCombatants(db(), encounterId, list),
    onSuccess,
  });
  const update = useMutation({
    mutationFn: async (v: { id: string; patch: CombatantPatch }) =>
      updateCombatant(db(), v.id, v.patch),
    onSuccess,
  });
  const hp = useMutation({
    mutationFn: async (v: { id: string; change: HpChange }) => changeHp(db(), v.id, v.change),
    onSuccess,
  });
  const remove = useMutation({
    mutationFn: async (id: string) => removeCombatant(db(), id),
    onSuccess,
  });
  const start = useMutation({
    mutationFn: async () => startEncounter(db(), encounterId),
    onSuccess,
  });
  const turn = useMutation({
    mutationFn: async (direction: 'next' | 'previous') => advanceTurn(db(), encounterId, direction),
    onSuccess,
  });
  const end = useMutation({
    mutationFn: async () => endEncounter(db(), encounterId),
    onSuccess,
  });
  /** Roll 1d20 + bonus for everyone without an initiative, or for everyone when `all` is set. */
  const rollInitiative = useMutation({
    mutationFn: async (v: {
      all: boolean;
      targets: { id: string; initBonus: number; initiative: number | null }[];
    }) => {
      for (const c of v.targets) {
        if (!v.all && c.initiative !== null) continue;
        const bonus = c.initBonus;
        const expr = bonus === 0 ? '1d20' : `1d20${bonus > 0 ? '+' : '-'}${Math.abs(bonus)}`;
        updateCombatant(db(), c.id, { initiative: rollDice(expr, cryptoRng).total });
      }
    },
    onSuccess,
  });

  return { add, update, hp, remove, start, turn, end, rollInitiative };
}

export function useMonsterSearch(query: string) {
  return useQuery({
    queryKey: ['monster-search', query],
    queryFn: () => listMonsters(getSrdDb(), { query: query.trim() || undefined }, { limit: 30 }),
    staleTime: Infinity,
  });
}
