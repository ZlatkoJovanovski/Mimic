import { asc, eq, inArray } from 'drizzle-orm';

import {
  abilityScores,
  conditions,
  damageTypes,
  languages,
  proficiencies,
  skills,
} from '../schema';
import { inRequestedOrder, toIndex, type SrdDb } from './common';

export type Condition = typeof conditions.$inferSelect;
export type Skill = typeof skills.$inferSelect;
export type AbilityScore = typeof abilityScores.$inferSelect;
export type Proficiency = typeof proficiencies.$inferSelect;

export const listConditions = (db: SrdDb): Condition[] =>
  db.select().from(conditions).orderBy(asc(conditions.name)).all();

export const getCondition = (db: SrdDb, index: string): Condition | undefined =>
  db
    .select()
    .from(conditions)
    .where(eq(conditions.index, toIndex(index)))
    .get();

export function getConditions(db: SrdDb, indexes: string[]): Condition[] {
  if (indexes.length === 0) return [];
  const wanted = indexes.map(toIndex);
  return inRequestedOrder(
    db.select().from(conditions).where(inArray(conditions.index, wanted)).all(),
    wanted,
  );
}

export const listSkills = (db: SrdDb): Skill[] =>
  db.select().from(skills).orderBy(asc(skills.name)).all();

export const listAbilityScores = (db: SrdDb): AbilityScore[] =>
  db.select().from(abilityScores).all();

export const listDamageTypes = (db: SrdDb) =>
  db.select().from(damageTypes).orderBy(asc(damageTypes.name)).all();

export const listLanguages = (db: SrdDb) =>
  db.select().from(languages).orderBy(asc(languages.name)).all();

export function getProficiencies(db: SrdDb, indexes: string[]): Proficiency[] {
  if (indexes.length === 0) return [];
  const wanted = indexes.map(toIndex);
  return inRequestedOrder(
    db.select().from(proficiencies).where(inArray(proficiencies.index, wanted)).all(),
    wanted,
  );
}
