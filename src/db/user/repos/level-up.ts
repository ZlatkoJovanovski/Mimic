import { and, asc, eq } from 'drizzle-orm';

import { newId } from '@/domain/ids';
import { appendHpRoll, type AsiChoice } from '@/rules/level-up';

import { characterChoices, characterClasses, characterProficiencies, characters } from '../schema';
import { now, stamp, touch, type UserDb } from './common';

export interface LevelUpApply {
  /** Content ref of the class, e.g. "srd:fighter". */
  classRef: string;
  /** Hit die size of the class (d10 -> 10). */
  hitDie: number;
  /** The die result for this level: a roll, or the average. */
  hpDie: number;
  /** Hit points this level adds (die plus Constitution, at least 1); added to current HP. */
  hpGain: number;
  /** Chosen subclass ref, when this level picks one. */
  subclassRef?: string | null;
  /** Ability Score Improvement, or a feat ref. */
  asi?: AsiChoice | { feat: string } | null;
  /** Proficiencies gained by taking a first level in a new class (slugs such as "light-armor"). */
  proficiencies?: string[];
  /** Skills chosen for a first level in a new class (slugs such as "skill-stealth"). */
  skills?: string[];
}

const kindOf = (slug: string): 'armor' | 'weapon' | 'tool' =>
  slug.endsWith('armor') || slug === 'shields'
    ? 'armor'
    : slug.endsWith('tools')
      ? 'tool'
      : 'weapon';

/**
 * Apply one level of progression to a character in a single transaction: the class row (new or
 * existing), recorded hit point die, subclass, ability improvement, multiclass proficiencies and
 * current hit points. Throws if the character does not exist.
 */
export function applyLevelUp(db: UserDb, characterId: string, input: LevelUpApply): void {
  db.transaction((tx) => {
    const character = tx.select().from(characters).where(eq(characters.id, characterId)).get();
    if (!character) throw new Error('Character not found');
    const classes = tx
      .select()
      .from(characterClasses)
      .where(eq(characterClasses.characterId, characterId))
      .orderBy(asc(characterClasses.ordinal))
      .all();
    const row = classes.find((c) => c.classRef === input.classRef);
    const classIndex = input.classRef.replace(/^srd:/, '');

    let newClassLevel: number;
    if (row) {
      newClassLevel = row.level + 1;
      tx.update(characterClasses)
        .set(
          touch({
            level: newClassLevel,
            hpRolls: appendHpRoll(
              row.hpRolls,
              newClassLevel,
              row.ordinal === 0,
              input.hitDie,
              input.hpDie,
            ),
            ...(input.subclassRef ? { subclassRef: input.subclassRef } : {}),
          }),
        )
        .where(eq(characterClasses.id, row.id))
        .run();
    } else {
      newClassLevel = 1;
      tx.insert(characterClasses)
        .values({
          id: newId(),
          characterId,
          classRef: input.classRef,
          subclassRef: input.subclassRef ?? null,
          level: 1,
          ordinal: classes.length,
          hpRolls: [input.hpDie],
          ...stamp(),
        })
        .run();
    }

    if (input.asi) {
      const key = `level:${classIndex}:${newClassLevel}:asi`;
      tx.delete(characterChoices)
        .where(and(eq(characterChoices.characterId, characterId), eq(characterChoices.key, key)))
        .run();
      tx.insert(characterChoices)
        .values({ id: newId(), characterId, key, value: input.asi, ...stamp() })
        .run();
    }

    if (!row && input.skills?.length) {
      const haveSkills = new Set(
        tx
          .select()
          .from(characterProficiencies)
          .where(eq(characterProficiencies.characterId, characterId))
          .all()
          .filter((p) => p.kind === 'skill')
          .map((p) => p.ref.replace(/^skill-/, '')),
      );
      for (const slug of input.skills) {
        if (haveSkills.has(slug.replace(/^skill-/, ''))) continue;
        tx.insert(characterProficiencies)
          .values({
            id: newId(),
            characterId,
            kind: 'skill',
            ref: slug,
            level: 'proficient',
            source: 'class',
            ...stamp(),
          })
          .run();
      }
    }

    if (!row && input.proficiencies?.length) {
      const have = new Set(
        tx
          .select()
          .from(characterProficiencies)
          .where(eq(characterProficiencies.characterId, characterId))
          .all()
          .map((p) => `${p.kind}:${p.ref}`),
      );
      for (const slug of input.proficiencies) {
        const kind = kindOf(slug);
        if (have.has(`${kind}:${slug}`)) continue;
        tx.insert(characterProficiencies)
          .values({
            id: newId(),
            characterId,
            kind,
            ref: slug,
            level: 'proficient',
            source: 'class',
            ...stamp(),
          })
          .run();
      }
    }

    tx.update(characters)
      .set({ hpCurrent: character.hpCurrent + input.hpGain, updatedAt: now() })
      .where(eq(characters.id, characterId))
      .run();
  });
}
