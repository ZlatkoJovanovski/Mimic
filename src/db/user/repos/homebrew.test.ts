/** @jest-environment node */
import { setIdGenerator } from '@/domain/ids';
import { HIT_START } from '@/features/compendium/fts-query';
import { createTestUserDb, type TestUserDb } from '@/test/db';

import { searchHomebrew } from '../search';
import { setClock } from './common';
import {
  createHomebrew,
  getHomebrew,
  HomebrewError,
  listHomebrew,
  restoreHomebrew,
  softDeleteHomebrew,
  updateHomebrew,
} from './homebrew';

let t: TestUserDb;
let n = 0;

beforeEach(() => {
  t = createTestUserDb();
  n = 0;
  setClock(() => 1000 + n);
  setIdGenerator(() => `id${String(n++).padStart(5, '0')}`);
});
afterEach(() => {
  setClock();
  setIdGenerator();
  t.sqlite.close();
});

const shield = () =>
  createHomebrew(t.db, {
    kind: 'item',
    name: 'Shield +1',
    data: {
      category: 'armor',
      armor: { category: 'Shield', base: 2, dexBonus: false },
      modifiers: [{ target: 'ac', value: 1, label: 'Shield +1' }],
    },
  });

describe('homebrew repo', () => {
  it('creates and reads back validated data with defaults', () => {
    const id = shield();
    const e = getHomebrew(t.db, id)!;
    expect(e).toMatchObject({ id, kind: 'item', name: 'Shield +1' });
    expect(e.kind === 'item' && e.data.modifiers).toEqual([
      { target: 'ac', op: 'add', value: 1, label: 'Shield +1' },
    ]);
    expect(e.kind === 'item' && e.data.armor?.maxBonus).toBeNull();
  });

  it('refuses invalid input with a readable message and stores nothing', () => {
    expect(() =>
      createHomebrew(t.db, { kind: 'spell', name: 'Bad', data: { level: 12, desc: 'x' } }),
    ).toThrow(HomebrewError);
    expect(() => createHomebrew(t.db, { kind: 'item', name: ' ', data: {} })).toThrow(/name/i);
    expect(listHomebrew(t.db)).toEqual([]);
  });

  it('lists by name, filtered by kind and name text', () => {
    shield();
    createHomebrew(t.db, { kind: 'item', name: 'Amulet of Luck', data: {} });
    createHomebrew(t.db, { kind: 'spell', name: 'Glow', data: { level: 0, desc: 'Light.' } });
    expect(listHomebrew(t.db).map((e) => e.name)).toEqual(['Amulet of Luck', 'Glow', 'Shield +1']);
    expect(listHomebrew(t.db, { kind: 'item' }).map((e) => e.name)).toEqual([
      'Amulet of Luck',
      'Shield +1',
    ]);
    expect(listHomebrew(t.db, { query: 'shi' }).map((e) => e.name)).toEqual(['Shield +1']);
    expect(listHomebrew(t.db, { query: '%' })).toEqual([]);
  });

  it('updates the name and data, validating against the entry kind', () => {
    const id = createHomebrew(t.db, {
      kind: 'spell',
      name: 'Glow',
      data: { level: 0, desc: 'A.' },
    });
    updateHomebrew(t.db, id, { name: 'Bright Glow', data: { level: 1, desc: 'Brighter.' } });
    expect(getHomebrew(t.db, id)).toMatchObject({ name: 'Bright Glow', data: { level: 1 } });
    expect(() => updateHomebrew(t.db, id, { data: { level: 99, desc: 'x' } })).toThrow(
      HomebrewError,
    );
    expect(getHomebrew(t.db, id)!.data).toMatchObject({ level: 1 });
    // The kind cannot change: item data is not valid for a spell.
    expect(() => updateHomebrew(t.db, id, { data: { category: 'armor' } })).toThrow(HomebrewError);
    expect(() => updateHomebrew(t.db, 'missing', { name: 'x' })).toThrow(/no longer exists/);
  });

  it('soft-deletes and restores', () => {
    const id = shield();
    softDeleteHomebrew(t.db, id);
    expect(getHomebrew(t.db, id)).toBeUndefined();
    expect(listHomebrew(t.db)).toEqual([]);
    restoreHomebrew(t.db, id);
    expect(getHomebrew(t.db, id)).toBeDefined();
  });

  it('skips stored rows whose data no longer fits the schema', () => {
    const id = shield();
    t.sqlite
      .prepare('update homebrew set data = \'{"modifiers":[{"target":"luck"}]}\' where id = ?')
      .run(id);
    expect(getHomebrew(t.db, id)).toBeUndefined();
    expect(listHomebrew(t.db)).toEqual([]);
  });

  it('is searchable by name and content, and stays in sync with edits and deletes', () => {
    const id = createHomebrew(t.db, {
      kind: 'spell',
      name: 'Moonbeam of Doom',
      data: { level: 2, desc: 'A silvery column falls.' },
    });
    expect(searchHomebrew(t.db, 'moonbeam')[0]).toMatchObject({
      ref: id,
      kind: 'spell',
      source: 'hb',
    });
    expect(searchHomebrew(t.db, 'silvery')[0]!.snippet).toContain(HIT_START);
    updateHomebrew(t.db, id, { name: 'Sunbeam' });
    expect(searchHomebrew(t.db, 'moonbeam')).toHaveLength(0);
    expect(searchHomebrew(t.db, 'sunbeam')).toHaveLength(1);
    softDeleteHomebrew(t.db, id);
    expect(searchHomebrew(t.db, 'sunbeam')).toHaveLength(0);
  });
});
