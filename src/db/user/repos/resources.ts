import { and, eq } from 'drizzle-orm';

import { newId } from '@/domain/ids';
import type { RestPlan } from '@/rules/rest';

import { activityLog, characterClasses, characters, resources, spellSlotUsage } from '../schema';
import { now, stamp, touch, type UserDb } from './common';

export interface ResourceRef {
  key: string;
  name: string;
  resetOn: 'short' | 'long';
}

/** Save the current value of a class resource. The row is created the first time it changes. */
export function setResource(
  db: UserDb,
  characterId: string,
  def: ResourceRef,
  current: number,
): void {
  const value = Math.max(0, Math.floor(current));
  const row = db
    .select()
    .from(resources)
    .where(and(eq(resources.characterId, characterId), eq(resources.key, def.key)))
    .get();
  if (row) {
    db.update(resources)
      .set(touch({ current: value }))
      .where(eq(resources.id, row.id))
      .run();
  } else {
    db.insert(resources)
      .values({
        id: newId(),
        characterId,
        key: def.key,
        name: def.name,
        maxOverride: null,
        current: value,
        resetOn: def.resetOn,
        sourceRef: 'auto',
        sort: 0,
        ...stamp(),
      })
      .run();
  }
  db.update(characters).set(touch({})).where(eq(characters.id, characterId)).run();
}

/** Apply a planned rest in one transaction and write it to the activity log. */
export function applyRest(
  db: UserDb,
  characterId: string,
  kind: 'short' | 'long',
  plan: RestPlan,
  defs: readonly ResourceRef[],
): void {
  const { patch } = plan;
  db.transaction((tx) => {
    tx.update(characters)
      .set(
        touch({
          hpCurrent: patch.hpCurrent,
          hpTemp: patch.hpTemp,
          exhaustion: patch.exhaustion,
          deathSuccess: patch.deathSuccess,
          deathFail: patch.deathFail,
          concentrationSpellRef: patch.concentration,
        }),
      )
      .where(eq(characters.id, characterId))
      .run();

    for (const [classIndex, used] of Object.entries(patch.hitDiceUsed)) {
      tx.update(characterClasses)
        .set(touch({ hitDiceUsed: used }))
        .where(
          and(
            eq(characterClasses.characterId, characterId),
            eq(characterClasses.classRef, `srd:${classIndex}`),
          ),
        )
        .run();
    }

    for (const [key, value] of Object.entries(patch.resources)) {
      const def = defs.find((d) => d.key === key);
      if (def) setResource(tx, characterId, def, value);
    }

    if (patch.resetStandardSlots) {
      tx.update(spellSlotUsage)
        .set({ used: 0, updatedAt: now() })
        .where(
          and(eq(spellSlotUsage.characterId, characterId), eq(spellSlotUsage.kind, 'standard')),
        )
        .run();
    }
    if (patch.resetPactSlots) {
      tx.update(spellSlotUsage)
        .set({ used: 0, updatedAt: now() })
        .where(and(eq(spellSlotUsage.characterId, characterId), eq(spellSlotUsage.kind, 'pact')))
        .run();
    }

    tx.insert(activityLog)
      .values({
        id: newId(),
        characterId,
        encounterId: null,
        type: kind === 'short' ? 'short_rest' : 'long_rest',
        payload: { healed: plan.healed, changes: plan.changes },
        ...stamp(),
      })
      .run();
  });
}
