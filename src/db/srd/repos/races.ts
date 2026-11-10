import { asc, eq, inArray } from 'drizzle-orm';

import { backgrounds, feats, races, subraces, traits } from '../schema';
import { inRequestedOrder, toIndex, type SrdDb } from './common';

export type Race = typeof races.$inferSelect;
export type Subrace = typeof subraces.$inferSelect;
export type Trait = typeof traits.$inferSelect;
export type Background = typeof backgrounds.$inferSelect;
export type Feat = typeof feats.$inferSelect;

export const listRaces = (db: SrdDb): Race[] =>
  db.select().from(races).orderBy(asc(races.name)).all();

export const getRace = (db: SrdDb, index: string): Race | undefined =>
  db
    .select()
    .from(races)
    .where(eq(races.index, toIndex(index)))
    .get();

export const listSubraces = (db: SrdDb, raceIndex: string): Subrace[] =>
  db
    .select()
    .from(subraces)
    .where(eq(subraces.raceIndex, toIndex(raceIndex)))
    .orderBy(asc(subraces.name))
    .all();

export const getSubrace = (db: SrdDb, index: string): Subrace | undefined =>
  db
    .select()
    .from(subraces)
    .where(eq(subraces.index, toIndex(index)))
    .get();

export function getTraits(db: SrdDb, indexes: string[]): Trait[] {
  if (indexes.length === 0) return [];
  const wanted = indexes.map(toIndex);
  return inRequestedOrder(
    db.select().from(traits).where(inArray(traits.index, wanted)).all(),
    wanted,
  );
}

export const listBackgrounds = (db: SrdDb): Background[] =>
  db.select().from(backgrounds).orderBy(asc(backgrounds.name)).all();

export const getBackground = (db: SrdDb, index: string): Background | undefined =>
  db
    .select()
    .from(backgrounds)
    .where(eq(backgrounds.index, toIndex(index)))
    .get();

export const listFeats = (db: SrdDb): Feat[] =>
  db.select().from(feats).orderBy(asc(feats.name)).all();

export const getFeat = (db: SrdDb, index: string): Feat | undefined =>
  db
    .select()
    .from(feats)
    .where(eq(feats.index, toIndex(index)))
    .get();
