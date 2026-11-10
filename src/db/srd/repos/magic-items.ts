import { and, asc, eq, inArray, type SQL } from 'drizzle-orm';

import { magicItems } from '../schema';
import { inRequestedOrder, nameContains, toIndex, type Page, type SrdDb } from './common';

export type MagicItem = typeof magicItems.$inferSelect;

export interface MagicItemFilter {
  rarity?: string;
  requiresAttunement?: boolean;
  source?: string;
  query?: string;
}

export const getMagicItem = (db: SrdDb, index: string): MagicItem | undefined =>
  db
    .select()
    .from(magicItems)
    .where(eq(magicItems.index, toIndex(index)))
    .get();

export function getManyMagicItems(db: SrdDb, indexes: string[]): MagicItem[] {
  if (indexes.length === 0) return [];
  const wanted = indexes.map(toIndex);
  return inRequestedOrder(
    db.select().from(magicItems).where(inArray(magicItems.index, wanted)).all(),
    wanted,
  );
}

export function listMagicItems(
  db: SrdDb,
  filter: MagicItemFilter = {},
  page: Page = {},
): MagicItem[] {
  const where: SQL[] = [];
  if (filter.rarity) where.push(eq(magicItems.rarity, filter.rarity));
  if (filter.requiresAttunement !== undefined) {
    where.push(eq(magicItems.requiresAttunement, filter.requiresAttunement ? 1 : 0));
  }
  if (filter.source) where.push(eq(magicItems.source, filter.source));
  if (filter.query?.trim()) where.push(nameContains(magicItems.name, filter.query));
  let q = db
    .select()
    .from(magicItems)
    .where(and(...where))
    .orderBy(asc(magicItems.name))
    .$dynamic();
  if (page.limit !== undefined) q = q.limit(page.limit).offset(page.offset ?? 0);
  return q.all();
}
