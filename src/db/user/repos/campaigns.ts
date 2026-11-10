import { and, desc, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';

import { newId } from '@/domain/ids';

import { campaigns } from '../schema';
import { now, stamp, touch, type UserDb } from './common';

export type Campaign = typeof campaigns.$inferSelect;

export const newCampaignSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
  description: z.string().default(''),
});
export type NewCampaign = z.input<typeof newCampaignSchema>;

export function createCampaign(db: UserDb, input: NewCampaign): Campaign {
  const data = newCampaignSchema.parse(input);
  const row = { id: newId(), ...data, deletedAt: null, ...stamp() };
  db.insert(campaigns).values(row).run();
  return row;
}

export const getCampaign = (db: UserDb, id: string): Campaign | undefined =>
  db
    .select()
    .from(campaigns)
    .where(and(eq(campaigns.id, id), isNull(campaigns.deletedAt)))
    .get();

export const listCampaigns = (db: UserDb): Campaign[] =>
  db
    .select()
    .from(campaigns)
    .where(isNull(campaigns.deletedAt))
    .orderBy(desc(campaigns.updatedAt))
    .all();

export function updateCampaign(db: UserDb, id: string, patch: Partial<NewCampaign>): void {
  const data = newCampaignSchema.partial().parse(patch);
  db.update(campaigns).set(touch(data)).where(eq(campaigns.id, id)).run();
}

export function softDeleteCampaign(db: UserDb, id: string): void {
  const t = now();
  db.update(campaigns).set({ deletedAt: t, updatedAt: t }).where(eq(campaigns.id, id)).run();
}
