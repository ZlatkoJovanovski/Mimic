import { and, asc, eq, sql } from 'drizzle-orm';

import { newId } from '@/domain/ids';
import { canAttune, canPutInContainer } from '@/rules/inventory';
import type { Purse } from '@/rules/currency';

import { characters, inventoryItems } from '../schema';
import { stamp, touch, type UserDb } from './common';

export type InventoryRow = typeof inventoryItems.$inferSelect;

export interface NewInventoryItem {
  itemRef?: string | null;
  customName?: string | null;
  quantity?: number;
  weightEachOverride?: number | null;
  containerId?: string | null;
  notes?: string;
}

export interface InventoryPatch {
  quantity?: number;
  equipped?: boolean;
  attuned?: boolean;
  containerId?: string | null;
  weightEachOverride?: number | null;
  customName?: string | null;
  notes?: string;
}

export class InventoryError extends Error {
  constructor(
    readonly code: 'attunement-limit' | 'bad-container' | 'not-found' | 'invalid',
    message: string,
  ) {
    super(message);
    this.name = 'InventoryError';
  }
}

const bump = (db: UserDb, characterId: string) =>
  db.update(characters).set(touch({})).where(eq(characters.id, characterId)).run();

const rowsOf = (db: UserDb, characterId: string) =>
  db
    .select()
    .from(inventoryItems)
    .where(eq(inventoryItems.characterId, characterId))
    .orderBy(asc(inventoryItems.sort), asc(inventoryItems.createdAt))
    .all();

/**
 * Add an item. A bundled item (with an `itemRef`) that is already in the same place just gets its
 * quantity increased; custom items always get their own row.
 */
export function addItem(db: UserDb, characterId: string, input: NewInventoryItem): string {
  const quantity = Math.max(1, Math.floor(input.quantity ?? 1));
  if (!input.itemRef && !input.customName?.trim()) {
    throw new InventoryError('invalid', 'An item needs a name or a reference.');
  }
  return db.transaction((tx) => {
    const rows = rowsOf(tx, characterId);
    if (input.itemRef) {
      const same = rows.find(
        (r) =>
          r.itemRef === input.itemRef &&
          r.customName === null &&
          r.weightEachOverride === null &&
          (r.containerId ?? null) === (input.containerId ?? null),
      );
      if (same) {
        tx.update(inventoryItems)
          .set(touch({ quantity: same.quantity + quantity }))
          .where(eq(inventoryItems.id, same.id))
          .run();
        bump(tx, characterId);
        return same.id;
      }
    }
    const id = newId();
    tx.insert(inventoryItems)
      .values({
        id,
        characterId,
        itemRef: input.itemRef ?? null,
        customName: input.customName?.trim() || null,
        quantity,
        weightEachOverride: input.weightEachOverride ?? null,
        equipped: 0,
        attuned: 0,
        containerId: input.containerId ?? null,
        notes: input.notes ?? '',
        sort: rows.length,
        ...stamp(),
      })
      .run();
    bump(tx, characterId);
    return id;
  });
}

/** Change an item. Attuning a fourth item and cyclic containers are refused. */
export function updateItem(
  db: UserDb,
  characterId: string,
  id: string,
  patch: InventoryPatch,
): void {
  db.transaction((tx) => {
    const rows = rowsOf(tx, characterId);
    const row = rows.find((r) => r.id === id);
    if (!row) throw new InventoryError('not-found', 'That item no longer exists.');

    if (
      patch.attuned === true &&
      row.attuned === 0 &&
      !canAttune(rows.filter((r) => r.attuned === 1).length)
    ) {
      throw new InventoryError('attunement-limit', 'You can be attuned to at most 3 items.');
    }
    if (patch.containerId !== undefined && !canPutInContainer(rows, id, patch.containerId)) {
      throw new InventoryError('bad-container', 'An item cannot be put inside itself.');
    }
    const set: Partial<typeof inventoryItems.$inferInsert> = {};
    if (patch.quantity !== undefined) set.quantity = Math.max(1, Math.floor(patch.quantity));
    if (patch.equipped !== undefined) set.equipped = patch.equipped ? 1 : 0;
    if (patch.attuned !== undefined) set.attuned = patch.attuned ? 1 : 0;
    if (patch.containerId !== undefined) set.containerId = patch.containerId;
    if (patch.weightEachOverride !== undefined) set.weightEachOverride = patch.weightEachOverride;
    if (patch.customName !== undefined) set.customName = patch.customName?.trim() || null;
    if (patch.notes !== undefined) set.notes = patch.notes;
    tx.update(inventoryItems)
      .set(touch(set))
      .where(and(eq(inventoryItems.id, id), eq(inventoryItems.characterId, characterId)))
      .run();
    bump(tx, characterId);
  });
}

/** Remove an item. Things that were inside it become loose. */
export function removeItem(db: UserDb, characterId: string, id: string): void {
  db.delete(inventoryItems)
    .where(and(eq(inventoryItems.id, id), eq(inventoryItems.characterId, characterId)))
    .run();
  bump(db, characterId);
}

/** Replace the character's coins. Amounts are whole numbers, never negative. */
export function setCoins(db: UserDb, characterId: string, purse: Purse): void {
  const clean = (n: number) => Math.max(0, Math.floor(n));
  db.update(characters)
    .set(
      touch({
        cp: clean(purse.cp),
        sp: clean(purse.sp),
        ep: clean(purse.ep),
        gp: clean(purse.gp),
        pp: clean(purse.pp),
      }),
    )
    .where(eq(characters.id, characterId))
    .run();
}

export const countAttuned = (db: UserDb, characterId: string): number =>
  db
    .select({ n: sql<number>`count(*)` })
    .from(inventoryItems)
    .where(and(eq(inventoryItems.characterId, characterId), eq(inventoryItems.attuned, 1)))
    .get()?.n ?? 0;
