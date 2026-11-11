import { and, eq } from 'drizzle-orm';

import { newId } from '@/domain/ids';
import type { SlotChoice } from '@/rules/spells/casting';

import { activityLog, characters, characterSpells, spellSlotUsage } from '../schema';
import { now, stamp, touch, type UserDb } from './common';

export type CharacterSpell = typeof characterSpells.$inferSelect;

export interface NewCharacterSpell {
  spellRef: string;
  classRef: string;
  prepared?: boolean;
  alwaysPrepared?: boolean;
}

const bump = (db: UserDb, characterId: string) =>
  db.update(characters).set(touch({})).where(eq(characters.id, characterId)).run();

/** Add a spell to a character's list. Adding the same spell for the same class again does nothing. */
export function addSpell(db: UserDb, characterId: string, input: NewCharacterSpell): string {
  const existing = db
    .select()
    .from(characterSpells)
    .where(
      and(
        eq(characterSpells.characterId, characterId),
        eq(characterSpells.spellRef, input.spellRef),
        eq(characterSpells.classRef, input.classRef),
      ),
    )
    .get();
  if (existing) return existing.id;
  const id = newId();
  db.insert(characterSpells)
    .values({
      id,
      characterId,
      spellRef: input.spellRef,
      classRef: input.classRef,
      prepared: input.prepared === false ? 0 : 1,
      alwaysPrepared: input.alwaysPrepared ? 1 : 0,
      notes: '',
      ...stamp(),
    })
    .run();
  bump(db, characterId);
  return id;
}

export function removeSpell(db: UserDb, characterId: string, id: string): void {
  db.delete(characterSpells)
    .where(and(eq(characterSpells.id, id), eq(characterSpells.characterId, characterId)))
    .run();
  bump(db, characterId);
}

export function setPrepared(db: UserDb, characterId: string, id: string, prepared: boolean): void {
  db.update(characterSpells)
    .set(touch({ prepared: prepared ? 1 : 0 }))
    .where(and(eq(characterSpells.id, id), eq(characterSpells.characterId, characterId)))
    .run();
  bump(db, characterId);
}

/** Set how many slots of a level are used (Pact Magic uses kind "pact"). */
export function setSlotUsed(db: UserDb, characterId: string, slot: SlotChoice, used: number): void {
  const value = Math.max(0, Math.floor(used));
  db.insert(spellSlotUsage)
    .values({ characterId, kind: slot.kind, slotLevel: slot.level, used: value, updatedAt: now() })
    .onConflictDoUpdate({
      target: [spellSlotUsage.characterId, spellSlotUsage.kind, spellSlotUsage.slotLevel],
      set: { used: value, updatedAt: now() },
    })
    .run();
  bump(db, characterId);
}

export function setConcentration(db: UserDb, characterId: string, spellRef: string | null): void {
  db.update(characters)
    .set(touch({ concentrationSpellRef: spellRef }))
    .where(eq(characters.id, characterId))
    .run();
}

export interface CastInput {
  spellRef: string;
  spellName: string;
  spellLevel: number;
  /** The slot spent; null for cantrips and rituals. */
  slot: SlotChoice | null;
  concentration: boolean;
  ritual?: boolean;
}

/**
 * Cast a spell in one transaction: spend the slot, start concentration (ending any earlier one) and
 * write the activity log. `currentUsed` is the used count of the chosen slot before the cast.
 */
export function castSpell(
  db: UserDb,
  characterId: string,
  input: CastInput,
  currentUsed: number,
): void {
  db.transaction((tx) => {
    if (input.slot) setSlotUsed(tx, characterId, input.slot, currentUsed + 1);
    if (input.concentration) setConcentration(tx, characterId, input.spellRef);
    tx.insert(activityLog)
      .values({
        id: newId(),
        characterId,
        encounterId: null,
        type: 'cast',
        payload: {
          spell: input.spellRef,
          name: input.spellName,
          level: input.spellLevel,
          slot: input.slot,
          concentration: input.concentration,
          ritual: input.ritual ?? false,
        },
        ...stamp(),
      })
      .run();
  });
}
