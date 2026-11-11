import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { getSrdDb } from '@/db/srd/client';
import { getUserDb } from '@/db/user/client';
import {
  addSpell,
  castSpell,
  removeSpell,
  setConcentration,
  setPrepared,
  setSlotUsed,
  type CastInput,
  type NewCharacterSpell,
} from '@/db/user/repos/spells';
import { characterKeys } from '@/features/characters/keys';
import type { SheetData } from '@/features/sheet/hooks/use-character-sheet';
import { perf } from '@/lib/perf';
import type { SlotChoice } from '@/rules/spells/casting';

import { loadSpellcasting, type SpellcastingData } from '../spellcasting-data';

/** Slot totals, usage and the spell list for a loaded character sheet. */
export function useSpellcasting(data: SheetData | null | undefined): SpellcastingData | null {
  return useMemo(
    () =>
      data
        ? perf.time('spells tab data', () => loadSpellcasting(getSrdDb(), data, getUserDb()))
        : null,
    [data],
  );
}

/** Spell list, slot, concentration and cast writes. Each one refreshes the character. */
export function useSpellActions(characterId: string) {
  const client = useQueryClient();
  const onSuccess = () => client.invalidateQueries({ queryKey: characterKeys.all });
  const db = () => getUserDb();

  const add = useMutation({
    mutationFn: async (v: NewCharacterSpell) => void addSpell(db(), characterId, v),
    onSuccess,
  });
  const remove = useMutation({
    mutationFn: async (id: string) => removeSpell(db(), characterId, id),
    onSuccess,
  });
  const prepare = useMutation({
    mutationFn: async (v: { id: string; prepared: boolean }) =>
      setPrepared(db(), characterId, v.id, v.prepared),
    onSuccess,
  });
  const slotUsed = useMutation({
    mutationFn: async (v: { slot: SlotChoice; used: number }) =>
      setSlotUsed(db(), characterId, v.slot, v.used),
    onSuccess,
  });
  const cast = useMutation({
    mutationFn: async (v: { input: CastInput; currentUsed: number }) =>
      castSpell(db(), characterId, v.input, v.currentUsed),
    onSuccess,
  });
  const endConcentration = useMutation({
    mutationFn: async () => setConcentration(db(), characterId, null),
    onSuccess,
  });

  return { add, remove, prepare, slotUsed, cast, endConcentration };
}
