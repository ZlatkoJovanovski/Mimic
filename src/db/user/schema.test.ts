/** @jest-environment node */
import { eq } from 'drizzle-orm';

import { createTestUserDb } from '@/test/db';

import * as s from './schema';

const now = 1_700_000_000_000;
const stamp = { createdAt: now, updatedAt: now };

function setup() {
  const t = createTestUserDb();
  t.db
    .insert(s.characters)
    .values({ id: 'c1', name: 'Elara', ...stamp })
    .run();
  return t;
}

describe('user schema', () => {
  it('creates every table from the plan', () => {
    const { sqlite } = createTestUserDb();
    const names = (
      sqlite.prepare("select name from sqlite_master where type='table'").all() as {
        name: string;
      }[]
    ).map((r) => r.name);
    for (const n of [
      'campaigns',
      'characters',
      'character_classes',
      'character_choices',
      'character_proficiencies',
      'modifiers',
      'character_spells',
      'spell_slot_usage',
      'resources',
      'character_conditions',
      'inventory_items',
      'homebrew',
      'notes',
      'encounters',
      'combatants',
      'roll_history',
      'activity_log',
      'notes_fts',
      'homebrew_search',
    ]) {
      expect(names).toContain(n);
    }
  });

  it('applies sensible defaults to a new character', () => {
    const { db } = setup();
    const c = db.select().from(s.characters).where(eq(s.characters.id, 'c1')).get();
    expect(c).toMatchObject({
      str: 10,
      hpCurrent: 0,
      inspiration: 0,
      abilityMethod: 'manual',
      gp: 0,
    });
  });

  it('cascades deletes from a character to its children', () => {
    const { db } = setup();
    db.insert(s.characterClasses)
      .values({ id: 'k1', characterId: 'c1', classRef: 'srd:fighter', ...stamp })
      .run();
    db.insert(s.inventoryItems)
      .values({ id: 'i1', characterId: 'c1', customName: 'Rope', ...stamp })
      .run();
    db.insert(s.characterConditions)
      .values({ characterId: 'c1', conditionRef: 'srd:poisoned', updatedAt: now })
      .run();
    db.insert(s.spellSlotUsage)
      .values({ characterId: 'c1', kind: 'standard', slotLevel: 1, used: 1, updatedAt: now })
      .run();
    db.delete(s.characters).where(eq(s.characters.id, 'c1')).run();
    expect(db.select().from(s.characterClasses).all()).toHaveLength(0);
    expect(db.select().from(s.inventoryItems).all()).toHaveLength(0);
    expect(db.select().from(s.characterConditions).all()).toHaveLength(0);
    expect(db.select().from(s.spellSlotUsage).all()).toHaveLength(0);
  });

  it('keeps roll history when a character is deleted', () => {
    const { db } = setup();
    db.insert(s.rollHistory)
      .values({
        id: 'r1',
        expression: '1d20',
        result: [14],
        total: 14,
        characterId: 'c1',
        ...stamp,
      })
      .run();
    db.delete(s.characters).where(eq(s.characters.id, 'c1')).run();
    const row = db.select().from(s.rollHistory).get();
    expect(row?.characterId).toBeNull();
  });

  it('rejects duplicate choice keys per character', () => {
    const { db } = setup();
    const row = {
      characterId: 'c1',
      key: 'race:half-elf:ability',
      value: ['str', 'dex'],
      ...stamp,
    };
    db.insert(s.characterChoices)
      .values({ id: 'x1', ...row })
      .run();
    expect(() =>
      db
        .insert(s.characterChoices)
        .values({ id: 'x2', ...row })
        .run(),
    ).toThrow();
  });

  it('rejects rows pointing at a missing character', () => {
    const { db } = createTestUserDb();
    expect(() =>
      db
        .insert(s.modifiers)
        .values({ id: 'm1', characterId: 'nope', target: 'ac', op: 'add', value: 1, ...stamp })
        .run(),
    ).toThrow();
  });

  it('detaches items from a deleted container', () => {
    const { db } = setup();
    db.insert(s.inventoryItems)
      .values({ id: 'bag', characterId: 'c1', customName: 'Bag', ...stamp })
      .run();
    db.insert(s.inventoryItems)
      .values({ id: 'rope', characterId: 'c1', customName: 'Rope', containerId: 'bag', ...stamp })
      .run();
    db.delete(s.inventoryItems).where(eq(s.inventoryItems.id, 'bag')).run();
    expect(db.select().from(s.inventoryItems).get()?.containerId).toBeNull();
  });
});

describe('full-text search triggers', () => {
  const find = (sqlite: ReturnType<typeof createTestUserDb>['sqlite'], q: string) =>
    (
      sqlite.prepare('select note_id from notes_fts where notes_fts match ?').all(q) as {
        note_id: string;
      }[]
    ).map((r) => r.note_id);

  it('indexes inserted notes and follows updates and deletes', () => {
    const { sqlite, db } = setup();
    db.insert(s.notes)
      .values({ id: 'n1', title: 'Goblin ambush', body: 'Crossed the old bridge', ...stamp })
      .run();
    expect(find(sqlite, 'goblin')).toEqual(['n1']);
    expect(find(sqlite, 'bridg*')).toEqual(['n1']);

    db.update(s.notes)
      .set({ body: 'Met a dragon', title: 'Dragon' })
      .where(eq(s.notes.id, 'n1'))
      .run();
    expect(find(sqlite, 'goblin')).toEqual([]);
    expect(find(sqlite, 'dragon')).toEqual(['n1']);

    db.delete(s.notes).where(eq(s.notes.id, 'n1')).run();
    expect(find(sqlite, 'dragon')).toEqual([]);
  });

  it('indexes homebrew by name and data', () => {
    const { sqlite, db } = setup();
    db.insert(s.homebrew)
      .values({
        id: 'h1',
        kind: 'item',
        name: 'Sunblade',
        data: { desc: 'glows brightly' },
        ...stamp,
      })
      .run();
    const hit = (q: string) =>
      (
        sqlite
          .prepare('select hb_id from homebrew_search where homebrew_search match ?')
          .all(q) as { hb_id: string }[]
      ).map((r) => r.hb_id);
    expect(hit('sunblade')).toEqual(['h1']);
    expect(hit('glows')).toEqual(['h1']);
  });

  it('cascades note deletion when a character is deleted', () => {
    const { sqlite, db } = setup();
    db.insert(s.notes)
      .values({ id: 'n2', characterId: 'c1', title: 'Secret', body: 'xyzzy', ...stamp })
      .run();
    db.delete(s.characters).where(eq(s.characters.id, 'c1')).run();
    expect(find(sqlite, 'xyzzy')).toEqual([]);
  });
});
