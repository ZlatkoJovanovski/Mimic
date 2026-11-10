import { and, asc, eq, gte, inArray, lte, type SQL } from 'drizzle-orm';

import { spellClasses, spells } from '../schema';
import { inRequestedOrder, nameContains, toIndex, type Page, type SrdDb } from './common';

export type Spell = typeof spells.$inferSelect;

export interface SpellFilter {
  classIndex?: string;
  level?: number;
  /** Inclusive range; ignored when `level` is set. */
  minLevel?: number;
  maxLevel?: number;
  school?: string;
  concentration?: boolean;
  ritual?: boolean;
  /** Document key, e.g. "srd-5.1" or "deepm". */
  source?: string;
  query?: string;
}

export function getSpell(db: SrdDb, index: string): Spell | undefined {
  return db
    .select()
    .from(spells)
    .where(eq(spells.index, toIndex(index)))
    .get();
}

export function getSpells(db: SrdDb, indexes: string[]): Spell[] {
  if (indexes.length === 0) return [];
  const wanted = indexes.map(toIndex);
  return inRequestedOrder(
    db.select().from(spells).where(inArray(spells.index, wanted)).all(),
    wanted,
  );
}

/** Spells ordered by level then name. */
export function listSpells(db: SrdDb, filter: SpellFilter = {}, page: Page = {}): Spell[] {
  const where: SQL[] = [];
  if (filter.classIndex) {
    where.push(
      inArray(
        spells.index,
        db
          .select({ i: spellClasses.spellIndex })
          .from(spellClasses)
          .where(eq(spellClasses.classIndex, filter.classIndex)),
      ),
    );
  }
  if (filter.level !== undefined) {
    where.push(eq(spells.level, filter.level));
  } else {
    if (filter.minLevel !== undefined) where.push(gte(spells.level, filter.minLevel));
    if (filter.maxLevel !== undefined) where.push(lte(spells.level, filter.maxLevel));
  }
  if (filter.school) where.push(eq(spells.school, filter.school));
  if (filter.concentration !== undefined)
    where.push(eq(spells.concentration, filter.concentration ? 1 : 0));
  if (filter.ritual !== undefined) where.push(eq(spells.ritual, filter.ritual ? 1 : 0));
  if (filter.source) where.push(eq(spells.source, filter.source));
  if (filter.query?.trim()) where.push(nameContains(spells.name, filter.query));

  let q = db
    .select()
    .from(spells)
    .where(and(...where))
    .orderBy(asc(spells.level), asc(spells.name))
    .$dynamic();
  if (page.limit !== undefined) q = q.limit(page.limit).offset(page.offset ?? 0);
  return q.all();
}
