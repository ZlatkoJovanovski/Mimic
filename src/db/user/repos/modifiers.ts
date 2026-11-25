import { and, asc, eq } from 'drizzle-orm';

import { newId } from '@/domain/ids';
import { modifierFormSchema, type ModifierForm } from '@/features/sheet/modifier-form';

import { characters, modifiers } from '../schema';
import { stamp, touch, type UserDb } from './common';

export type ModifierRow = typeof modifiers.$inferSelect;

export const listModifiers = (db: UserDb, characterId: string): ModifierRow[] =>
  db
    .select()
    .from(modifiers)
    .where(eq(modifiers.characterId, characterId))
    .orderBy(asc(modifiers.createdAt))
    .all();

const bump = (db: UserDb, characterId: string) =>
  db.update(characters).set(touch({})).where(eq(characters.id, characterId)).run();

/** Add a manual modifier (validated). Returns its id. */
export function addModifier(db: UserDb, characterId: string, input: ModifierForm): string {
  const data = modifierFormSchema.parse(input);
  const id = newId();
  db.insert(modifiers)
    .values({
      id,
      characterId,
      target: data.target,
      op: data.op,
      value: data.dice ? 0 : data.value,
      dice: data.dice ?? null,
      sourceLabel: data.label,
      active: 1,
      ...stamp(),
    })
    .run();
  bump(db, characterId);
  return id;
}

export function setModifierActive(
  db: UserDb,
  characterId: string,
  id: string,
  active: boolean,
): void {
  db.update(modifiers)
    .set(touch({ active: active ? 1 : 0 }))
    .where(and(eq(modifiers.id, id), eq(modifiers.characterId, characterId)))
    .run();
  bump(db, characterId);
}

export function deleteModifier(db: UserDb, characterId: string, id: string): void {
  db.delete(modifiers)
    .where(and(eq(modifiers.id, id), eq(modifiers.characterId, characterId)))
    .run();
  bump(db, characterId);
}
