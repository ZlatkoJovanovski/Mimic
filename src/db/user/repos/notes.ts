import { and, desc, eq, isNull, sql } from 'drizzle-orm';

import { newId } from '@/domain/ids';
import {
  buildFtsQuery,
  HIT_END,
  HIT_START,
  normalizeForRank,
} from '@/features/compendium/fts-query';

import { isValidIsoDate } from '@/lib/date';

import { notes } from '../schema';
import { now, stamp, touch, type UserDb } from './common';

export type Note = typeof notes.$inferSelect;

export const MAX_TAGS = 10;
const MAX_TAG_LENGTH = 30;

export class NoteError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NoteError';
  }
}

/** Tags are lower case, without "#", unique, and limited in number and length. */
export function normalizeTags(input: readonly string[]): string[] {
  const out: string[] = [];
  for (const raw of input) {
    const tag = raw.trim().replace(/^#+/, '').toLowerCase().slice(0, MAX_TAG_LENGTH).trim();
    if (tag && !out.includes(tag)) out.push(tag);
    if (out.length >= MAX_TAGS) break;
  }
  return out;
}

/** "a, #B, a" -> ["a", "b"]. */
export const parseTags = (text: string): string[] => normalizeTags(text.split(/[,;\n]/));

/** A real calendar date as YYYY-MM-DD, or null for empty input. Throws NoteError for anything else. */
function cleanDate(value: string | null | undefined): string | null {
  if (value === null || value === undefined || value.trim() === '') return null;
  const v = value.trim();
  if (!isValidIsoDate(v)) throw new NoteError('Use the date format YYYY-MM-DD.');
  return v;
}

export interface NewNote {
  characterId?: string | null;
  campaignId?: string | null;
  title?: string;
  body?: string;
  tags?: string[];
  sessionDate?: string | null;
}

export function createNote(db: UserDb, input: NewNote = {}): string {
  const id = newId();
  db.insert(notes)
    .values({
      id,
      characterId: input.characterId ?? null,
      campaignId: input.campaignId ?? null,
      title: input.title ?? '',
      body: input.body ?? '',
      tags: normalizeTags(input.tags ?? []),
      sessionDate: cleanDate(input.sessionDate),
      pinned: 0,
      deletedAt: null,
      ...stamp(),
    })
    .run();
  return id;
}

export const getNote = (db: UserDb, id: string): Note | undefined =>
  db
    .select()
    .from(notes)
    .where(and(eq(notes.id, id), isNull(notes.deletedAt)))
    .get();

export interface NoteFilter {
  characterId?: string;
  campaignId?: string;
  tag?: string;
}

/** Pinned notes first, then by session date and last change (newest first). */
export function listNotes(db: UserDb, filter: NoteFilter = {}): Note[] {
  const where = [isNull(notes.deletedAt)];
  if (filter.characterId) where.push(eq(notes.characterId, filter.characterId));
  if (filter.campaignId) where.push(eq(notes.campaignId, filter.campaignId));
  const rows = db
    .select()
    .from(notes)
    .where(and(...where))
    .orderBy(
      desc(notes.pinned),
      sql`${notes.sessionDate} IS NULL`,
      desc(notes.sessionDate),
      desc(notes.updatedAt),
    )
    .all();
  const tag = filter.tag?.trim().toLowerCase();
  return tag ? rows.filter((n) => n.tags.includes(tag)) : rows;
}

/** Every tag in use, most used first. */
export function listTags(db: UserDb, filter: Pick<NoteFilter, 'characterId'> = {}): string[] {
  const counts = new Map<string, number>();
  for (const n of listNotes(db, filter)) {
    for (const t of n.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([t]) => t);
}

export interface NotePatch {
  title?: string;
  body?: string;
  tags?: string[];
  sessionDate?: string | null;
  pinned?: boolean;
}

export function updateNote(db: UserDb, id: string, patch: NotePatch): void {
  const set: Partial<typeof notes.$inferInsert> = {};
  if (patch.title !== undefined) set.title = patch.title;
  if (patch.body !== undefined) set.body = patch.body;
  if (patch.tags !== undefined) set.tags = normalizeTags(patch.tags);
  if (patch.sessionDate !== undefined) set.sessionDate = cleanDate(patch.sessionDate);
  if (patch.pinned !== undefined) set.pinned = patch.pinned ? 1 : 0;
  db.update(notes).set(touch(set)).where(eq(notes.id, id)).run();
}

export function softDeleteNote(db: UserDb, id: string): void {
  const t = now();
  db.update(notes).set({ deletedAt: t, updatedAt: t }).where(eq(notes.id, id)).run();
}

export function restoreNote(db: UserDb, id: string): void {
  db.update(notes)
    .set(touch({ deletedAt: null }))
    .where(eq(notes.id, id))
    .run();
}

export interface NoteHit {
  id: string;
  title: string;
  /** Excerpt of the body with HIT_START/HIT_END around matches (may be empty). */
  snippet: string;
}

/** Full-text search in titles and bodies. Deleted notes are excluded. */
export function searchNotes(
  db: UserDb,
  input: string,
  opts: { characterId?: string; limit?: number } = {},
): NoteHit[] {
  const match = buildFtsQuery(input);
  if (!match) return [];
  const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200);
  const norm = normalizeForRank(input);
  const character = opts.characterId ? sql` AND n.character_id = ${opts.characterId}` : sql``;
  // Column order: note_id (unindexed), title, body.
  return db.all<NoteHit>(sql`
    SELECT n.id AS id, n.title AS title,
           snippet(notes_fts, 2, ${HIT_START}, ${HIT_END}, '…', 14) AS snippet
    FROM notes_fts AS s
    JOIN notes AS n ON n.id = s.note_id
    WHERE notes_fts MATCH ${match} AND n.deleted_at IS NULL${character}
    ORDER BY CASE WHEN lower(n.title) = ${norm} THEN 0 ELSE 1 END,
             bm25(notes_fts, 0.0, 5.0, 1.0)
    LIMIT ${limit}
  `);
}
