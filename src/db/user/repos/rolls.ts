import { desc, eq, inArray, sql } from 'drizzle-orm';

import { newId } from '@/domain/ids';
import type { RollResult } from '@/rules/dice/types';

import { rollHistory } from '../schema';
import { stamp, type UserDb } from './common';

export const ROLL_HISTORY_CAP = 500;

export type RollRecord = typeof rollHistory.$inferSelect;

export interface NewRoll {
  label?: string;
  result: RollResult;
  characterId?: string | null;
}

/** Save a roll and keep only the latest `ROLL_HISTORY_CAP` rows. */
export function addRoll(db: UserDb, input: NewRoll): RollRecord {
  const row = {
    id: newId(),
    expression: input.result.expression,
    label: input.label ?? '',
    result: input.result,
    total: input.result.total,
    characterId: input.characterId ?? null,
    ...stamp(),
  };
  db.transaction((tx) => {
    tx.insert(rollHistory).values(row).run();
    const [{ n }] = tx
      .select({ n: sql<number>`count(*)` })
      .from(rollHistory)
      .all() as [{ n: number }];
    if (n > ROLL_HISTORY_CAP) {
      const old = tx
        .select({ id: rollHistory.id })
        .from(rollHistory)
        .orderBy(rollHistory.createdAt, rollHistory.id)
        .limit(n - ROLL_HISTORY_CAP)
        .all()
        .map((r) => r.id);
      tx.delete(rollHistory).where(inArray(rollHistory.id, old)).run();
    }
  });
  return row;
}

/** Newest first. */
export function listRolls(
  db: UserDb,
  opts: { limit?: number; characterId?: string } = {},
): RollRecord[] {
  const q = db.select().from(rollHistory);
  const filtered = opts.characterId ? q.where(eq(rollHistory.characterId, opts.characterId)) : q;
  return filtered
    .orderBy(desc(rollHistory.createdAt), desc(rollHistory.id))
    .limit(opts.limit ?? 50)
    .all();
}

export function clearRolls(db: UserDb): void {
  db.delete(rollHistory).run();
}
