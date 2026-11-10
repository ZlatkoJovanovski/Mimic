import { asc, eq } from 'drizzle-orm';

import { ruleSections } from '../schema';
import { toIndex, type SrdDb } from './common';

export type RuleSection = typeof ruleSections.$inferSelect;

export const listRuleSections = (db: SrdDb): RuleSection[] =>
  db.select().from(ruleSections).orderBy(asc(ruleSections.ruleIndex), asc(ruleSections.name)).all();

export const getRuleSection = (db: SrdDb, index: string): RuleSection | undefined =>
  db
    .select()
    .from(ruleSections)
    .where(eq(ruleSections.index, toIndex(index)))
    .get();
