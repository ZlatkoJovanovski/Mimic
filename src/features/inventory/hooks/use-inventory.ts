import {
  equipmentBrief,
  excerpt,
  formatCp,
  magicItemBrief,
  propertyHelp,
} from '@/features/compendium/format';
import { refLabel } from '@/lib/ref-label';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { getSrdDb } from '@/db/srd/client';
import { listEquipment } from '@/db/srd/repos/equipment';
import { listMagicItems } from '@/db/srd/repos/magic-items';
import { getUserDb } from '@/db/user/client';
import {
  addItem,
  removeItem,
  setCoins,
  updateItem,
  type InventoryPatch,
  type NewInventoryItem,
} from '@/db/user/repos/inventory';
import { characterKeys } from '@/features/characters/keys';
import type { SheetData } from '@/features/sheet/hooks/use-character-sheet';
import type { Purse } from '@/rules/currency';

import { loadInventory, type InventoryEntry } from '../inventory-data';

export function useInventory(data: SheetData | null | undefined): InventoryEntry[] | null {
  return useMemo(
    () => (data ? loadInventory(getSrdDb(), data.aggregate, getUserDb()) : null),
    [data],
  );
}

export function useInventoryActions(characterId: string) {
  const client = useQueryClient();
  const onSuccess = () => client.invalidateQueries({ queryKey: characterKeys.all });
  const db = () => getUserDb();

  const add = useMutation({
    mutationFn: async (v: NewInventoryItem) => addItem(db(), characterId, v),
    onSuccess,
  });
  const update = useMutation({
    mutationFn: async (v: { id: string; patch: InventoryPatch }) =>
      updateItem(db(), characterId, v.id, v.patch),
    onSuccess,
  });
  const remove = useMutation({
    mutationFn: async (id: string) => removeItem(db(), characterId, id),
    onSuccess,
  });
  const coins = useMutation({
    mutationFn: async (purse: Purse) => setCoins(db(), characterId, purse),
    onSuccess,
  });
  return { add, update, remove, coins };
}

export interface ItemChoice {
  ref: string;
  name: string;
  /** Short line for the old one-line list (kept for homebrew rows). */
  detail: string;
  kind?: string;
  keyFacts?: string;
  facts?: string;
  summary?: string;
  details?: string;
  help?: string[];
}

/** Search bundled equipment and magic items by name for the add-item screen. */
export function useItemSearch(kind: 'equipment' | 'magic', query: string) {
  return useQuery<ItemChoice[]>({
    queryKey: ['item-search', kind, query],
    queryFn: () =>
      kind === 'equipment'
        ? listEquipment(getSrdDb(), { query }, { limit: 40 }).map((e) => ({
            ref: `srd:${e.index}`,
            name: e.name,
            detail: [e.category, e.weight ? `${e.weight} lb` : null].filter(Boolean).join(' · '),
            kind: refLabel(e.category),
            keyFacts: equipmentBrief(e),
            facts: [formatCp(e.costCp), e.weight ? `${e.weight} lb` : '']
              .filter(Boolean)
              .join(' · '),
            help: propertyHelp(e.properties),
          }))
        : listMagicItems(getSrdDb(), { query }, { limit: 40 }).map((m) => ({
            ref: `srd:${m.index}`,
            name: m.name,
            detail: [m.rarity, m.requiresAttunement ? 'attunement' : null]
              .filter(Boolean)
              .join(' · '),
            kind: 'Magic item',
            keyFacts: magicItemBrief(m),
            summary: excerpt(m.desc, 170),
            details: m.desc,
          })),
    staleTime: Infinity,
  });
}
