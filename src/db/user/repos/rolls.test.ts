/** @jest-environment node */
import { newId, setIdGenerator } from '@/domain/ids';
import { seededRng } from '@/rules/dice/rng';
import { rollDice } from '@/rules/dice/roll';
import { createTestUserDb, type TestUserDb } from '@/test/db';

import { setClock } from './common';
import { addRoll, clearRolls, listRolls, ROLL_HISTORY_CAP } from './rolls';

let t: TestUserDb;
let clock = 0;
let n = 0;

beforeEach(() => {
  t = createTestUserDb();
  clock = 1000;
  n = 0;
  setClock(() => clock++);
  setIdGenerator(() => `id${String(n++).padStart(5, '0')}`);
});
afterEach(() => {
  setClock();
  setIdGenerator();
  t.sqlite.close();
});

const roll = (expr = '1d20+3') => rollDice(expr, seededRng(1));

describe('roll history', () => {
  it('stores a roll with its label and returns newest first', () => {
    addRoll(t.db, { result: roll('1d20'), label: 'Stealth' });
    const second = addRoll(t.db, { result: roll('2d6+1') });
    const list = listRolls(t.db);
    expect(list.map((r) => r.id)[0]).toBe(second.id);
    expect(list[1]).toMatchObject({ label: 'Stealth', expression: '1d20' });
    expect(list[0]!.total).toBe(second.total);
    expect((list[0]!.result as { terms: unknown[] }).terms).toHaveLength(2);
  });

  it('caps the history at 500, dropping the oldest', () => {
    for (let i = 0; i < ROLL_HISTORY_CAP + 7; i++)
      addRoll(t.db, { result: roll(), label: `r${i}` });
    const all = listRolls(t.db, { limit: 1000 });
    expect(all).toHaveLength(ROLL_HISTORY_CAP);
    expect(all[0]!.label).toBe(`r${ROLL_HISTORY_CAP + 6}`);
    expect(all.at(-1)!.label).toBe('r7');
  });

  it('filters by character and clears', () => {
    t.sqlite
      .prepare("insert into characters (id, name, created_at, updated_at) values ('c1','A',1,1)")
      .run();
    addRoll(t.db, { result: roll(), characterId: 'c1' });
    addRoll(t.db, { result: roll() });
    expect(listRolls(t.db, { characterId: 'c1' })).toHaveLength(1);
    expect(listRolls(t.db)).toHaveLength(2);
    clearRolls(t.db);
    expect(listRolls(t.db)).toHaveLength(0);
    expect(newId()).toBeTruthy();
  });
});
