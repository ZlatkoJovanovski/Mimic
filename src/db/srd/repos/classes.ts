import { and, asc, eq, inArray, isNull } from 'drizzle-orm';

import { classLevels, classes, subclasses } from '../schema';
import { inRequestedOrder, toIndex, type SrdDb } from './common';

export type SrdClass = typeof classes.$inferSelect;
export type Subclass = typeof subclasses.$inferSelect;
export type ClassLevel = typeof classLevels.$inferSelect;

export const listClasses = (db: SrdDb): SrdClass[] =>
  db.select().from(classes).orderBy(asc(classes.name)).all();

export const getClass = (db: SrdDb, index: string): SrdClass | undefined =>
  db
    .select()
    .from(classes)
    .where(eq(classes.index, toIndex(index)))
    .get();

export function getClasses(db: SrdDb, indexes: string[]): SrdClass[] {
  if (indexes.length === 0) return [];
  const wanted = indexes.map(toIndex);
  return inRequestedOrder(
    db.select().from(classes).where(inArray(classes.index, wanted)).all(),
    wanted,
  );
}

export const listSubclasses = (db: SrdDb, classIndex: string): Subclass[] =>
  db
    .select()
    .from(subclasses)
    .where(eq(subclasses.classIndex, toIndex(classIndex)))
    .orderBy(asc(subclasses.name))
    .all();

export const getSubclass = (db: SrdDb, index: string): Subclass | undefined =>
  db
    .select()
    .from(subclasses)
    .where(eq(subclasses.index, toIndex(index)))
    .get();

export function getSubclasses(db: SrdDb, indexes: string[]): Subclass[] {
  if (indexes.length === 0) return [];
  const wanted = indexes.map(toIndex);
  return inRequestedOrder(
    db.select().from(subclasses).where(inArray(subclasses.index, wanted)).all(),
    wanted,
  );
}

/** Base class progression rows (no subclass), level 1..20. */
export const getClassLevels = (db: SrdDb, classIndex: string): ClassLevel[] =>
  db
    .select()
    .from(classLevels)
    .where(and(eq(classLevels.classIndex, toIndex(classIndex)), isNull(classLevels.subclassIndex)))
    .orderBy(asc(classLevels.level))
    .all();

export const getClassLevel = (
  db: SrdDb,
  classIndex: string,
  level: number,
): ClassLevel | undefined =>
  db
    .select()
    .from(classLevels)
    .where(
      and(
        eq(classLevels.classIndex, toIndex(classIndex)),
        eq(classLevels.level, level),
        isNull(classLevels.subclassIndex),
      ),
    )
    .get();

/** Subclass-specific rows (features granted by the subclass at each level). */
export const getSubclassLevels = (db: SrdDb, subclassIndex: string): ClassLevel[] =>
  db
    .select()
    .from(classLevels)
    .where(eq(classLevels.subclassIndex, toIndex(subclassIndex)))
    .orderBy(asc(classLevels.level))
    .all();
