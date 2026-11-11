import { and, asc, eq, isNull, type SQL } from 'drizzle-orm';

import {
  homebrewInputSchema,
  parseHomebrewData,
  type HomebrewInput,
  type HomebrewKind,
  type HomebrewParsed,
} from '@/domain/homebrew';
import { newId } from '@/domain/ids';
import { nameContains } from '@/db/srd/repos/common';

import { homebrew } from '../schema';
import { now, stamp, touch, type UserDb } from './common';

export type HomebrewEntry = HomebrewParsed & { id: string; createdAt: number; updatedAt: number };

export class HomebrewError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'HomebrewError';
  }
}

/** The first readable problem of a failed validation, e.g. "data.level: Too small". */
function firstIssue(error: { issues: { path: PropertyKey[]; message: string }[] }): string {
  const issue = error.issues[0];
  if (!issue) return 'Invalid homebrew.';
  const path = issue.path.filter((p) => p !== 'data').join('.');
  return path ? `${path}: ${issue.message}` : issue.message;
}

export function createHomebrew(db: UserDb, input: HomebrewInput): string {
  const parsed = homebrewInputSchema.safeParse(input);
  if (!parsed.success) throw new HomebrewError(firstIssue(parsed.error));
  const id = newId();
  db.insert(homebrew)
    .values({
      id,
      kind: parsed.data.kind,
      name: parsed.data.name,
      data: parsed.data.data,
      deletedAt: null,
      ...stamp(),
    })
    .run();
  return id;
}

type Row = typeof homebrew.$inferSelect;

/** Rows whose data no longer fits the schema (for example after a future change) are skipped. */
function toEntry(row: Row): HomebrewEntry | null {
  const data = parseHomebrewData(row.kind, row.data);
  if (!data) return null;
  return {
    id: row.id,
    kind: row.kind,
    name: row.name,
    data,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  } as HomebrewEntry;
}

export function getHomebrew(db: UserDb, id: string): HomebrewEntry | undefined {
  const row = db
    .select()
    .from(homebrew)
    .where(and(eq(homebrew.id, id), isNull(homebrew.deletedAt)))
    .get();
  return row ? (toEntry(row) ?? undefined) : undefined;
}

export interface HomebrewFilter {
  kind?: HomebrewKind;
  query?: string;
}

/** By name. Deleted entries are hidden. */
export function listHomebrew(db: UserDb, filter: HomebrewFilter = {}): HomebrewEntry[] {
  const where: SQL[] = [isNull(homebrew.deletedAt)];
  if (filter.kind) where.push(eq(homebrew.kind, filter.kind));
  if (filter.query?.trim()) where.push(nameContains(homebrew.name, filter.query));
  return db
    .select()
    .from(homebrew)
    .where(and(...where))
    .orderBy(asc(homebrew.name))
    .all()
    .flatMap((r) => toEntry(r) ?? []);
}

/** Change the name and/or data. The kind cannot change; the new data is validated for that kind. */
export function updateHomebrew(
  db: UserDb,
  id: string,
  patch: { name?: string; data?: Record<string, unknown> },
): void {
  const row = db
    .select()
    .from(homebrew)
    .where(and(eq(homebrew.id, id), isNull(homebrew.deletedAt)))
    .get();
  if (!row) throw new HomebrewError('That homebrew entry no longer exists.');
  const parsed = homebrewInputSchema.safeParse({
    kind: row.kind,
    name: patch.name ?? row.name,
    data: patch.data ?? row.data,
  });
  if (!parsed.success) throw new HomebrewError(firstIssue(parsed.error));
  db.update(homebrew)
    .set(touch({ name: parsed.data.name, data: parsed.data.data }))
    .where(eq(homebrew.id, id))
    .run();
}

export function softDeleteHomebrew(db: UserDb, id: string): void {
  const t = now();
  db.update(homebrew).set({ deletedAt: t, updatedAt: t }).where(eq(homebrew.id, id)).run();
}

export function restoreHomebrew(db: UserDb, id: string): void {
  db.update(homebrew)
    .set(touch({ deletedAt: null }))
    .where(eq(homebrew.id, id))
    .run();
}
