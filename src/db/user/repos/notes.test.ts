/** @jest-environment node */
import { setIdGenerator } from '@/domain/ids';
import { HIT_START } from '@/features/compendium/fts-query';
import { createTestUserDb, type TestUserDb } from '@/test/db';

import { createCharacter } from './characters';
import { setClock } from './common';
import {
  createNote,
  getNote,
  listNotes,
  listTags,
  normalizeTags,
  NoteError,
  parseTags,
  restoreNote,
  searchNotes,
  softDeleteNote,
  updateNote,
} from './notes';

let t: TestUserDb;
let n = 0;
let clock = 0;

beforeEach(() => {
  t = createTestUserDb();
  n = 0;
  clock = 1000;
  setClock(() => clock++);
  setIdGenerator(() => `id${String(n++).padStart(5, '0')}`);
});
afterEach(() => {
  setClock();
  setIdGenerator();
  t.sqlite.close();
});

describe('tags', () => {
  it('normalises, de-duplicates and limits tags', () => {
    expect(normalizeTags([' #Loot ', 'loot', 'NPC', '', '##x'])).toEqual(['loot', 'npc', 'x']);
    expect(normalizeTags(Array.from({ length: 20 }, (_, i) => `t${i}`))).toHaveLength(10);
    expect(normalizeTags(['a'.repeat(50)])[0]).toHaveLength(30);
    expect(parseTags('Quest, #npc; loot\nquest')).toEqual(['quest', 'npc', 'loot']);
  });
});

describe('notes', () => {
  it('creates, reads and updates a note', () => {
    const id = createNote(t.db, { title: 'Session 1', body: 'We met a dragon.', tags: ['#Plot'] });
    expect(getNote(t.db, id)).toMatchObject({
      title: 'Session 1',
      tags: ['plot'],
      pinned: 0,
      sessionDate: null,
    });
    updateNote(t.db, id, { body: 'New body', tags: ['npc', 'NPC'], pinned: true });
    expect(getNote(t.db, id)).toMatchObject({ body: 'New body', tags: ['npc'], pinned: 1 });
  });

  it('validates the session date', () => {
    const id = createNote(t.db, { sessionDate: '2026-03-14' });
    expect(getNote(t.db, id)!.sessionDate).toBe('2026-03-14');
    updateNote(t.db, id, { sessionDate: null });
    expect(getNote(t.db, id)!.sessionDate).toBeNull();
    updateNote(t.db, id, { sessionDate: '  ' });
    expect(getNote(t.db, id)!.sessionDate).toBeNull();
    for (const bad of ['14/03/2026', '2026-02-30', '2026-13-01', 'yesterday']) {
      expect(() => updateNote(t.db, id, { sessionDate: bad })).toThrow(NoteError);
    }
  });

  it('orders pinned notes first, then by session date, newest first, undated last', () => {
    const old = createNote(t.db, { title: 'old', sessionDate: '2026-01-01' });
    const recent = createNote(t.db, { title: 'recent', sessionDate: '2026-02-01' });
    const undated = createNote(t.db, { title: 'undated' });
    const pinned = createNote(t.db, { title: 'pinned', sessionDate: '2025-01-01' });
    updateNote(t.db, pinned, { pinned: true });
    expect(listNotes(t.db).map((x) => x.id)).toEqual([pinned, recent, old, undated]);
  });

  it('filters by tag and character, and lists tags by use', () => {
    const cid = createCharacter(t.db, {
      name: 'Brannoc',
      raceRef: 'srd:human',
      classes: [{ classRef: 'srd:fighter', level: 1 }],
      abilities: { str: 15, dex: 12, con: 14, int: 8, wis: 10, cha: 10 },
    } as never);
    createNote(t.db, { title: 'a', tags: ['loot', 'npc'] });
    createNote(t.db, { title: 'b', tags: ['loot'], characterId: cid });
    expect(listNotes(t.db, { tag: 'Loot' })).toHaveLength(2);
    expect(listNotes(t.db, { tag: 'npc' })).toHaveLength(1);
    expect(listNotes(t.db, { characterId: cid }).map((x) => x.title)).toEqual(['b']);
    expect(listTags(t.db)).toEqual(['loot', 'npc']);
    expect(listTags(t.db, { characterId: cid })).toEqual(['loot']);
  });

  it('soft-deleted notes disappear and can be restored', () => {
    const id = createNote(t.db, { title: 'x' });
    softDeleteNote(t.db, id);
    expect(getNote(t.db, id)).toBeUndefined();
    expect(listNotes(t.db)).toEqual([]);
    restoreNote(t.db, id);
    expect(getNote(t.db, id)).toBeDefined();
  });
});

describe('search', () => {
  it('finds words in the body and the title, with highlighted snippets', () => {
    const a = createNote(t.db, {
      title: 'Tavern brawl',
      body: 'The dwarf threw a tankard at the bard.',
    });
    createNote(t.db, { title: 'Road', body: 'We walked for days.' });
    const byBody = searchNotes(t.db, 'tankard');
    expect(byBody.map((h) => h.id)).toEqual([a]);
    expect(byBody[0]!.snippet).toContain(HIT_START);
    expect(searchNotes(t.db, 'brawl').map((h) => h.id)).toEqual([a]);
    expect(searchNotes(t.db, 'nothinghere')).toEqual([]);
    expect(searchNotes(t.db, '   ')).toEqual([]);
  });

  it('follows edits, hides deleted notes and can be limited to a character', () => {
    const id = createNote(t.db, { title: 'Plan', body: 'Rob the vault' });
    expect(searchNotes(t.db, 'vault')).toHaveLength(1);
    updateNote(t.db, id, { body: 'Rob the bank' });
    expect(searchNotes(t.db, 'vault')).toHaveLength(0);
    expect(searchNotes(t.db, 'bank')).toHaveLength(1);
    expect(searchNotes(t.db, 'bank', { characterId: 'someone-else' })).toHaveLength(0);
    softDeleteNote(t.db, id);
    expect(searchNotes(t.db, 'bank')).toHaveLength(0);
    restoreNote(t.db, id);
    expect(searchNotes(t.db, 'bank')).toHaveLength(1);
  });

  it('ranks an exact title match first, and ignores diacritics', () => {
    createNote(t.db, { title: 'Other', body: 'Strahd Strahd Strahd' });
    const exact = createNote(t.db, { title: 'Strahd', body: '' });
    expect(searchNotes(t.db, 'strahd')[0]!.id).toBe(exact);
    createNote(t.db, { title: 'Café', body: '' });
    expect(searchNotes(t.db, 'cafe')).toHaveLength(1);
  });
});
