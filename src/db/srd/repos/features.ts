import { and, asc, eq, inArray, isNull, lte, type SQL } from 'drizzle-orm';

import { features } from '../schema';
import { inRequestedOrder, toIndex, type SrdDb } from './common';

export type Feature = typeof features.$inferSelect;

export const getFeature = (db: SrdDb, index: string): Feature | undefined =>
  db
    .select()
    .from(features)
    .where(eq(features.index, toIndex(index)))
    .get();

export function getFeatures(db: SrdDb, indexes: string[]): Feature[] {
  if (indexes.length === 0) return [];
  const wanted = indexes.map(toIndex);
  return inRequestedOrder(
    db.select().from(features).where(inArray(features.index, wanted)).all(),
    wanted,
  );
}

export interface FeatureFilter {
  classIndex?: string;
  /** Pass `null` for class-only features (no subclass). */
  subclassIndex?: string | null;
  maxLevel?: number;
}

export function listFeatures(db: SrdDb, filter: FeatureFilter = {}): Feature[] {
  const where: SQL[] = [];
  if (filter.classIndex) where.push(eq(features.classIndex, toIndex(filter.classIndex)));
  if (filter.subclassIndex === null) where.push(isNull(features.subclassIndex));
  else if (filter.subclassIndex)
    where.push(eq(features.subclassIndex, toIndex(filter.subclassIndex)));
  if (filter.maxLevel !== undefined) where.push(lte(features.level, filter.maxLevel));
  return db
    .select()
    .from(features)
    .where(and(...where))
    .orderBy(asc(features.level), asc(features.name))
    .all();
}
