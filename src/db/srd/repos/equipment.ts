import { and, asc, eq, inArray, type SQL } from 'drizzle-orm';

import { equipment, equipmentCategories } from '../schema';
import { inRequestedOrder, nameContains, toIndex, type Page, type SrdDb } from './common';

export type Equipment = typeof equipment.$inferSelect;
export type EquipmentCategory = typeof equipmentCategories.$inferSelect;

export interface EquipmentFilter {
  /** Equipment category index, e.g. "weapon", "armor", "adventuring-gear". */
  category?: string;
  query?: string;
}

export const getEquipment = (db: SrdDb, index: string): Equipment | undefined =>
  db
    .select()
    .from(equipment)
    .where(eq(equipment.index, toIndex(index)))
    .get();

export function getManyEquipment(db: SrdDb, indexes: string[]): Equipment[] {
  if (indexes.length === 0) return [];
  const wanted = indexes.map(toIndex);
  return inRequestedOrder(
    db.select().from(equipment).where(inArray(equipment.index, wanted)).all(),
    wanted,
  );
}

export function listEquipment(
  db: SrdDb,
  filter: EquipmentFilter = {},
  page: Page = {},
): Equipment[] {
  const where: SQL[] = [];
  if (filter.category) where.push(eq(equipment.category, filter.category));
  if (filter.query?.trim()) where.push(nameContains(equipment.name, filter.query));
  let q = db
    .select()
    .from(equipment)
    .where(and(...where))
    .orderBy(asc(equipment.name))
    .$dynamic();
  if (page.limit !== undefined) q = q.limit(page.limit).offset(page.offset ?? 0);
  return q.all();
}

export const listEquipmentCategories = (db: SrdDb): EquipmentCategory[] =>
  db.select().from(equipmentCategories).orderBy(asc(equipmentCategories.name)).all();
