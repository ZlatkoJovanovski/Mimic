/** @jest-environment node */
import { setIdGenerator } from '@/domain/ids';
import { createTestSrdDb } from '@/test/srd-db';
import { createTestUserDb } from '@/test/db';

import { resolveRef } from './resolve-ref';
import { createHomebrew, softDeleteHomebrew } from './user/repos/homebrew';

const srd = createTestSrdDb();
const user = createTestUserDb();
afterAll(() => {
  srd.close();
  user.sqlite.close();
  setIdGenerator();
});

const dbs = { srd: srd.db, user: user.db };

describe('resolveRef', () => {
  it('finds bundled content of each kind', () => {
    expect(resolveRef(dbs, 'spell', 'srd:fireball')).toMatchObject({
      source: 'srd',
      kind: 'spell',
      name: 'Fireball',
      ref: 'srd:fireball',
    });
    expect(resolveRef(dbs, 'monster', 'srd:goblin')).toMatchObject({ name: 'Goblin' });
    expect(resolveRef(dbs, 'condition', 'srd:prone')).toMatchObject({ name: 'Prone' });
    expect(resolveRef(dbs, 'feature', 'srd:action-surge-1-use')).toMatchObject({
      name: expect.stringContaining('Action Surge'),
    });
  });

  it('finds equipment first and magic items second for the item kind', () => {
    expect(resolveRef(dbs, 'item', 'srd:longsword')).toMatchObject({ name: 'Longsword' });
    expect(resolveRef(dbs, 'item', 'srd:cloak-of-protection')).toMatchObject({
      name: 'Cloak of Protection',
    });
  });

  it('finds homebrew and returns its validated data', () => {
    const id = createHomebrew(user.db, {
      kind: 'item',
      name: 'Shield +1',
      data: { category: 'armor', modifiers: [{ target: 'ac', value: 1 }] },
    });
    const r = resolveRef(dbs, 'item', `hb:${id}`)!;
    expect(r).toMatchObject({ source: 'hb', kind: 'item', name: 'Shield +1', ref: `hb:${id}` });
    expect(r.data).toMatchObject({ category: 'armor' });
  });

  it('gives null for missing, deleted, wrong-kind and malformed references', () => {
    expect(resolveRef(dbs, 'spell', 'srd:does-not-exist')).toBeNull();
    expect(resolveRef(dbs, 'spell', 'hb:does-not-exist')).toBeNull();
    expect(resolveRef(dbs, 'spell', 'fireball')).toBeNull();
    expect(resolveRef(dbs, 'spell', '')).toBeNull();
    expect(resolveRef(dbs, 'spell', null)).toBeNull();
    expect(resolveRef(dbs, 'spell', undefined)).toBeNull();
    expect(resolveRef(dbs, 'monster', 'srd:fireball')).toBeNull();

    const id = createHomebrew(user.db, { kind: 'condition', name: 'Dazzled', data: { desc: 'x' } });
    expect(resolveRef(dbs, 'spell', `hb:${id}`)).toBeNull();
    softDeleteHomebrew(user.db, id);
    expect(resolveRef(dbs, 'condition', `hb:${id}`)).toBeNull();
  });
});
