import { and, asc, eq, gte, inArray, lte, type SQL } from 'drizzle-orm';

import { monsters } from '../schema';
import { inRequestedOrder, nameContains, toIndex, type Page, type SrdDb } from './common';

export type Monster = typeof monsters.$inferSelect;

export interface MonsterFilter {
  /** Inclusive challenge rating range (fractions allowed: 0.125, 0.25, 0.5). */
  minCr?: number;
  maxCr?: number;
  type?: string;
  size?: string;
  source?: string;
  query?: string;
}

export const getMonster = (db: SrdDb, index: string): Monster | undefined =>
  db
    .select()
    .from(monsters)
    .where(eq(monsters.index, toIndex(index)))
    .get();

export function getManyMonsters(db: SrdDb, indexes: string[]): Monster[] {
  if (indexes.length === 0) return [];
  const wanted = indexes.map(toIndex);
  return inRequestedOrder(
    db.select().from(monsters).where(inArray(monsters.index, wanted)).all(),
    wanted,
  );
}

/** Monsters ordered by challenge rating then name. */
export function listMonsters(db: SrdDb, filter: MonsterFilter = {}, page: Page = {}): Monster[] {
  const where: SQL[] = [];
  if (filter.minCr !== undefined) where.push(gte(monsters.cr, filter.minCr));
  if (filter.maxCr !== undefined) where.push(lte(monsters.cr, filter.maxCr));
  if (filter.type) where.push(eq(monsters.type, filter.type));
  if (filter.size) where.push(eq(monsters.size, filter.size));
  if (filter.source) where.push(eq(monsters.source, filter.source));
  if (filter.query?.trim()) where.push(nameContains(monsters.name, filter.query));
  let q = db
    .select()
    .from(monsters)
    .where(and(...where))
    .orderBy(asc(monsters.cr), asc(monsters.name))
    .$dynamic();
  if (page.limit !== undefined) q = q.limit(page.limit).offset(page.offset ?? 0);
  return q.all();
}
