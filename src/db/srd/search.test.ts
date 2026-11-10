/** @jest-environment node */
import { sql } from 'drizzle-orm';

import { mergeHits } from '@/features/compendium/search-all';
import { createTestUserDb } from '@/test/db';
import { createTestSrdDb } from '@/test/srd-db';

import { searchHomebrew } from '../user/search';
import { searchSrd } from './search';

const { db, close } = createTestSrdDb();
afterAll(close);

describe('searchSrd', () => {
  it('ranks Fireball first for "fireball"', () => {
    const hits = searchSrd(db, 'fireball');
    expect(hits[0]).toMatchObject({
      kind: 'spell',
      ref: 'fireball',
      name: 'Fireball',
      source: 'srd',
    });
  });

  it('finds conditions and rules by name', () => {
    expect(searchSrd(db, 'grappled', { kinds: ['condition'] }).map((h) => h.ref)).toContain(
      'grappled',
    );
    expect(searchSrd(db, 'order of combat').some((h) => h.ref === 'the-order-of-combat')).toBe(
      true,
    );
  });

  it('supports prefix and multi-word queries', () => {
    expect(searchSrd(db, 'fireb').some((h) => h.ref === 'fireball')).toBe(true);
    expect(searchSrd(db, 'concentr').length).toBeGreaterThan(0);
    expect(searchSrd(db, 'fire ball').length).toBeGreaterThanOrEqual(0); // must not throw
    expect(searchSrd(db, 'magic missile')[0]?.ref).toBe('magic-missile');
  });

  it('survives hostile input without SQL or FTS errors', () => {
    for (const q of [
      'wizard"',
      '"wizard',
      '" OR 1=1 --',
      "'; DROP TABLE spells; --",
      'NEAR(a b)',
      'name:fire*',
      '* * *',
      '(((',
      'a AND OR NOT',
      '\u0000fire',
    ]) {
      expect(() => searchSrd(db, q)).not.toThrow();
    }
    expect(searchSrd(db, '')).toEqual([]);
    expect(searchSrd(db, '"" ()')).toEqual([]);
    // The tables are still there after the injection attempt.
    expect(db.all<{ n: number }>(sql`select count(*) as n from spells`)[0]?.n).toBeGreaterThan(
      1000,
    );
  });

  it('filters by kind and respects the limit', () => {
    const spells = searchSrd(db, 'fire', { kinds: ['spell'] });
    expect(spells.length).toBeGreaterThan(3);
    expect(spells.every((h) => h.kind === 'spell')).toBe(true);
    expect(searchSrd(db, 'fire', { limit: 3 })).toHaveLength(3);
    expect(
      searchSrd(db, 'fire', { kinds: ['monster', 'spell'] }).every((h) =>
        ['monster', 'spell'].includes(h.kind),
      ),
    ).toBe(true);
  });

  it('returns highlighted snippets', () => {
    const hit = searchSrd(db, 'bright streak', { kinds: ['spell'] }).find(
      (h) => h.ref === 'fireball',
    );
    expect(hit?.snippet).toContain('\u0002');
  });

  it('is fast enough for typing', () => {
    const t0 = performance.now();
    for (let i = 0; i < 20; i++) searchSrd(db, 'drag');
    expect((performance.now() - t0) / 20).toBeLessThan(50);
  });
});

describe('searchHomebrew and mergeHits', () => {
  it('searches homebrew, hides soft-deleted rows and merges by score', () => {
    const { db: udb, sqlite } = createTestUserDb();
    const stamp = { createdAt: 1, updatedAt: 1 };
    sqlite
      .prepare(
        'insert into homebrew (id, kind, name, data, created_at, updated_at, deleted_at) values (?, ?, ?, ?, 1, 1, ?)',
      )
      .run('h1', 'spell', 'Fireball of Doom', JSON.stringify({ desc: 'a custom blaze' }), null);
    sqlite
      .prepare(
        'insert into homebrew (id, kind, name, data, created_at, updated_at, deleted_at) values (?, ?, ?, ?, 1, 1, ?)',
      )
      .run('h2', 'item', 'Fireproof Cloak', JSON.stringify({}), 99);
    void stamp;

    const hb = searchHomebrew(udb, 'fireball');
    expect(hb.map((h) => h.ref)).toEqual(['h1']);
    expect(hb[0]?.source).toBe('hb');
    expect(searchHomebrew(udb, 'fireproof')).toEqual([]);

    const merged = mergeHits([searchSrd(db, 'fireball'), hb], 5);
    expect(merged.length).toBeLessThanOrEqual(5);
    expect(merged.map((m) => m.source)).toContain('hb');
    sqlite.close();
    expect(merged.map((m) => m.score)).toEqual(
      [...merged.map((m) => m.score)].sort((a, b) => a - b),
    );
  });
});
