import { and, asc, desc, eq, inArray, isNull } from 'drizzle-orm';

import {
  characterPatchSchema,
  newCharacterSchema,
  type CharacterPatch,
  type CharacterSummary,
  type NewCharacter,
} from '@/domain/character';
import { newId } from '@/domain/ids';

import {
  activityLog,
  characterChoices,
  characterClasses,
  characterConditions,
  characterProficiencies,
  characterSpells,
  characters,
  inventoryItems,
  modifiers,
  resources,
  spellSlotUsage,
} from '../schema';
import { now, stamp, touch, type UserDb } from './common';

export type Character = typeof characters.$inferSelect;

/** A character with everything that belongs to it (notes and history are separate). */
export interface CharacterAggregate {
  character: Character;
  classes: (typeof characterClasses.$inferSelect)[];
  choices: (typeof characterChoices.$inferSelect)[];
  proficiencies: (typeof characterProficiencies.$inferSelect)[];
  modifiers: (typeof modifiers.$inferSelect)[];
  spells: (typeof characterSpells.$inferSelect)[];
  slotUsage: (typeof spellSlotUsage.$inferSelect)[];
  resources: (typeof resources.$inferSelect)[];
  conditions: (typeof characterConditions.$inferSelect)[];
  inventory: (typeof inventoryItems.$inferSelect)[];
}

/** Create a character with its classes, choices and proficiencies in one transaction. */
export function createCharacter(db: UserDb, input: NewCharacter): string {
  const data = newCharacterSchema.parse(input);
  const id = newId();
  db.transaction((tx) => {
    tx.insert(characters)
      .values({
        id,
        campaignId: data.campaignId ?? null,
        name: data.name,
        raceRef: data.raceRef ?? null,
        subraceRef: data.subraceRef ?? null,
        backgroundRef: data.backgroundRef ?? null,
        customBackground: data.customBackground ?? null,
        alignment: data.alignment ?? null,
        xp: data.xp,
        ...data.abilities,
        abilityMethod: data.abilityMethod,
        hpCurrent: data.hpCurrent,
        ...data.currency,
        ...stamp(),
      })
      .run();
    data.classes.forEach((c, ordinal) => {
      tx.insert(characterClasses)
        .values({
          id: newId(),
          characterId: id,
          classRef: c.classRef,
          subclassRef: c.subclassRef ?? null,
          level: c.level,
          ordinal,
          hpRolls: c.hpRolls,
          ...stamp(),
        })
        .run();
    });
    for (const c of data.choices) {
      tx.insert(characterChoices)
        .values({ id: newId(), characterId: id, key: c.key, value: c.value ?? null, ...stamp() })
        .run();
    }
    for (const p of data.proficiencies) {
      tx.insert(characterProficiencies)
        .values({ id: newId(), characterId: id, ...p, ...stamp() })
        .run();
    }
    data.inventory.forEach((item, sort) => {
      tx.insert(inventoryItems)
        .values({
          id: newId(),
          characterId: id,
          itemRef: item.itemRef ?? null,
          customName: item.customName ?? null,
          quantity: item.quantity,
          equipped: item.equipped ? 1 : 0,
          sort,
          ...stamp(),
        })
        .run();
    });
    for (const sp of data.spells) {
      tx.insert(characterSpells)
        .values({
          id: newId(),
          characterId: id,
          spellRef: sp.spellRef,
          classRef: sp.classRef,
          prepared: sp.prepared ? 1 : 0,
          alwaysPrepared: sp.alwaysPrepared ? 1 : 0,
          ...stamp(),
        })
        .run();
    }
  });
  return id;
}

/** SQLite limits how many values one query may take; stay well below it. */
const CHUNK = 400;

/** Group rows by the character they belong to, keeping their order. */
function byCharacter<T extends { characterId: string }>(rows: T[]): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const list = map.get(row.characterId);
    if (list) list.push(row);
    else map.set(row.characterId, [row]);
  }
  return map;
}

/**
 * Several characters with everything that belongs to them, using one query per table instead of
 * one per table per character. Characters that do not exist or are deleted are left out.
 */
export function getAggregates(db: UserDb, ids: readonly string[]): Map<string, CharacterAggregate> {
  const out = new Map<string, CharacterAggregate>();
  for (let i = 0; i < ids.length; i += CHUNK) {
    const chunk = ids.slice(i, i + CHUNK);
    const rows = db
      .select()
      .from(characters)
      .where(and(inArray(characters.id, chunk), isNull(characters.deletedAt)))
      .all();
    if (rows.length === 0) continue;
    const present = rows.map((r) => r.id);

    const classes = byCharacter(
      db
        .select()
        .from(characterClasses)
        .where(inArray(characterClasses.characterId, present))
        .orderBy(asc(characterClasses.ordinal))
        .all(),
    );
    const choices = byCharacter(
      db
        .select()
        .from(characterChoices)
        .where(inArray(characterChoices.characterId, present))
        .all(),
    );
    const proficiencyRows = byCharacter(
      db
        .select()
        .from(characterProficiencies)
        .where(inArray(characterProficiencies.characterId, present))
        .all(),
    );
    const modifierRows = byCharacter(
      db.select().from(modifiers).where(inArray(modifiers.characterId, present)).all(),
    );
    const spellRows = byCharacter(
      db.select().from(characterSpells).where(inArray(characterSpells.characterId, present)).all(),
    );
    const slotRows = byCharacter(
      db.select().from(spellSlotUsage).where(inArray(spellSlotUsage.characterId, present)).all(),
    );
    const resourceRows = byCharacter(
      db
        .select()
        .from(resources)
        .where(inArray(resources.characterId, present))
        .orderBy(asc(resources.sort))
        .all(),
    );
    const conditionRows = byCharacter(
      db
        .select()
        .from(characterConditions)
        .where(inArray(characterConditions.characterId, present))
        .all(),
    );
    const inventory = byCharacter(
      db
        .select()
        .from(inventoryItems)
        .where(inArray(inventoryItems.characterId, present))
        .orderBy(asc(inventoryItems.sort))
        .all(),
    );

    for (const character of rows) {
      out.set(character.id, {
        character,
        classes: classes.get(character.id) ?? [],
        choices: choices.get(character.id) ?? [],
        proficiencies: proficiencyRows.get(character.id) ?? [],
        modifiers: modifierRows.get(character.id) ?? [],
        spells: spellRows.get(character.id) ?? [],
        slotUsage: slotRows.get(character.id) ?? [],
        resources: resourceRows.get(character.id) ?? [],
        conditions: conditionRows.get(character.id) ?? [],
        inventory: inventory.get(character.id) ?? [],
      });
    }
  }
  return out;
}

export function getAggregate(db: UserDb, id: string): CharacterAggregate | undefined {
  return getAggregates(db, [id]).get(id);
}

/** Characters for the list screen, most recently changed first. Soft-deleted ones are hidden. */
export function listCharacters(
  db: UserDb,
  filter: { campaignId?: string } = {},
): CharacterSummary[] {
  const rows = db
    .select()
    .from(characters)
    .where(
      and(
        isNull(characters.deletedAt),
        filter.campaignId ? eq(characters.campaignId, filter.campaignId) : undefined,
      ),
    )
    .orderBy(desc(characters.updatedAt))
    .all();
  if (rows.length === 0) return [];
  const classRows = db
    .select()
    .from(characterClasses)
    .where(
      inArray(
        characterClasses.characterId,
        rows.map((r) => r.id),
      ),
    )
    .orderBy(asc(characterClasses.ordinal))
    .all();
  return rows.map((r) => {
    const cls = classRows.filter((c) => c.characterId === r.id);
    return {
      id: r.id,
      name: r.name,
      raceRef: r.raceRef,
      classes: cls.map((c) => ({
        classRef: c.classRef,
        subclassRef: c.subclassRef,
        level: c.level,
      })),
      totalLevel: cls.reduce((sum, c) => sum + c.level, 0),
      hpCurrent: r.hpCurrent,
      campaignId: r.campaignId,
      updatedAt: r.updatedAt,
    };
  });
}

/** Update editable fields. `updated_at` is set automatically. Unknown keys are rejected. */
export function updateCharacter(db: UserDb, id: string, patch: CharacterPatch): void {
  const data = characterPatchSchema.strict().parse(patch);
  if (Object.keys(data).length === 0) return;
  db.update(characters).set(touch(data)).where(eq(characters.id, id)).run();
}

export function softDeleteCharacter(db: UserDb, id: string): void {
  const t = now();
  db.update(characters).set({ deletedAt: t, updatedAt: t }).where(eq(characters.id, id)).run();
}

export function restoreCharacter(db: UserDb, id: string): void {
  db.update(characters)
    .set(touch({ deletedAt: null }))
    .where(eq(characters.id, id))
    .run();
}

/**
 * Copy a character and everything that belongs to it under new ids. Notes, roll history and the
 * activity log are not copied. Container links between inventory items are preserved.
 */
export function duplicateCharacter(
  db: UserDb,
  id: string,
  opts: { name?: string } = {},
): string | undefined {
  const src = getAggregate(db, id);
  if (!src) return undefined;
  const newCharId = newId();
  db.transaction((tx) => {
    const fresh = stamp();
    tx.insert(characters)
      .values({
        ...src.character,
        id: newCharId,
        name: opts.name ?? `${src.character.name} (copy)`,
        deletedAt: null,
        ...fresh,
      })
      .run();

    const copy = <T extends { id: string; characterId: string }>(rows: T[]) =>
      rows.map((r) => ({ ...r, id: newId(), characterId: newCharId, ...fresh }));

    if (src.classes.length) tx.insert(characterClasses).values(copy(src.classes)).run();
    if (src.choices.length) tx.insert(characterChoices).values(copy(src.choices)).run();
    if (src.proficiencies.length)
      tx.insert(characterProficiencies).values(copy(src.proficiencies)).run();
    if (src.modifiers.length) tx.insert(modifiers).values(copy(src.modifiers)).run();
    if (src.spells.length) tx.insert(characterSpells).values(copy(src.spells)).run();
    if (src.resources.length) tx.insert(resources).values(copy(src.resources)).run();
    for (const s of src.slotUsage) {
      tx.insert(spellSlotUsage)
        .values({ ...s, characterId: newCharId, updatedAt: fresh.updatedAt })
        .run();
    }
    for (const c of src.conditions) {
      tx.insert(characterConditions)
        .values({ ...c, characterId: newCharId, updatedAt: fresh.updatedAt })
        .run();
    }

    // Inventory: insert without container links, then re-link using the new ids.
    const idMap = new Map(src.inventory.map((i) => [i.id, newId()]));
    for (const item of src.inventory) {
      tx.insert(inventoryItems)
        .values({
          ...item,
          id: idMap.get(item.id)!,
          characterId: newCharId,
          containerId: null,
          ...fresh,
        })
        .run();
    }
    for (const item of src.inventory) {
      if (item.containerId && idMap.has(item.containerId)) {
        tx.update(inventoryItems)
          .set({ containerId: idMap.get(item.containerId)! })
          .where(eq(inventoryItems.id, idMap.get(item.id)!))
          .run();
      }
    }
  });
  return newCharId;
}

/** Remove the activity log rows for a character (used by "clear history"). */
export function clearActivity(db: UserDb, characterId: string): void {
  db.delete(activityLog).where(eq(activityLog.characterId, characterId)).run();
}

/** Turn a condition on or off for a character (poisoned, prone, ...). `ref` is e.g. "srd:poisoned". */
export function setCondition(
  db: UserDb,
  characterId: string,
  conditionRef: string,
  on: boolean,
  note = '',
): void {
  if (on) {
    db.insert(characterConditions)
      .values({ characterId, conditionRef, note, updatedAt: now() })
      .onConflictDoUpdate({
        target: [characterConditions.characterId, characterConditions.conditionRef],
        set: { note, updatedAt: now() },
      })
      .run();
  } else {
    db.delete(characterConditions)
      .where(
        and(
          eq(characterConditions.characterId, characterId),
          eq(characterConditions.conditionRef, conditionRef),
        ),
      )
      .run();
  }
  db.update(characters).set(touch({})).where(eq(characters.id, characterId)).run();
}
