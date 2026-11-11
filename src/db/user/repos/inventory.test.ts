/** @jest-environment node */
import { setIdGenerator } from '@/domain/ids';
import { createTestUserDb, type TestUserDb } from '@/test/db';

import { createCharacter, getAggregate } from './characters';
import { setClock } from './common';
import {
  addItem,
  countAttuned,
  InventoryError,
  removeItem,
  setCoins,
  updateItem,
} from './inventory';

let t: TestUserDb;
let cid: string;
let n = 0;

beforeEach(() => {
  t = createTestUserDb();
  n = 0;
  setClock(() => 1000 + n);
  setIdGenerator(() => `id${String(n++).padStart(5, '0')}`);
  cid = createCharacter(t.db, {
    name: 'Brannoc',
    raceRef: 'srd:human',
    classes: [{ classRef: 'srd:fighter', level: 1 }],
    abilities: { str: 15, dex: 12, con: 14, int: 8, wis: 10, cha: 10 },
  } as never);
});
afterEach(() => {
  setClock();
  setIdGenerator();
  t.sqlite.close();
});

const items = () => getAggregate(t.db, cid)!.inventory;

describe('inventory items', () => {
  it('adds items and merges the same bundled item', () => {
    const a = addItem(t.db, cid, { itemRef: 'srd:rope-hempen-50-feet', quantity: 1 });
    const b = addItem(t.db, cid, { itemRef: 'srd:rope-hempen-50-feet', quantity: 2 });
    expect(b).toBe(a);
    expect(items()).toHaveLength(1);
    expect(items()[0]!.quantity).toBe(3);
  });

  it('keeps custom items separate and requires a name', () => {
    addItem(t.db, cid, { customName: 'Lucky coin' });
    addItem(t.db, cid, { customName: 'Lucky coin' });
    expect(items()).toHaveLength(2);
    expect(() => addItem(t.db, cid, { customName: '  ' })).toThrow(InventoryError);
  });

  it('updates quantity (minimum 1), equipped and notes', () => {
    const id = addItem(t.db, cid, { itemRef: 'srd:longsword' });
    updateItem(t.db, cid, id, { quantity: 0, equipped: true, notes: 'Family heirloom' });
    expect(items()[0]).toMatchObject({ quantity: 1, equipped: 1, notes: 'Family heirloom' });
    updateItem(t.db, cid, id, { equipped: false });
    expect(items()[0]!.equipped).toBe(0);
  });

  it('limits attunement to three items', () => {
    const ids = ['a', 'b', 'c', 'd'].map((x) => addItem(t.db, cid, { customName: x }));
    ids.slice(0, 3).forEach((id) => updateItem(t.db, cid, id, { attuned: true }));
    expect(countAttuned(t.db, cid)).toBe(3);
    expect(() => updateItem(t.db, cid, ids[3]!, { attuned: true })).toThrow(/at most 3/);
    // Already-attuned items can be updated again, and freeing one makes room.
    updateItem(t.db, cid, ids[0]!, { attuned: true, notes: 'ok' });
    updateItem(t.db, cid, ids[0]!, { attuned: false });
    updateItem(t.db, cid, ids[3]!, { attuned: true });
    expect(countAttuned(t.db, cid)).toBe(3);
  });

  it('puts items in containers, refuses loops, and frees contents when a container is removed', () => {
    const pack = addItem(t.db, cid, { customName: 'Backpack' });
    const pouch = addItem(t.db, cid, { customName: 'Pouch' });
    const rope = addItem(t.db, cid, { customName: 'Rope' });
    updateItem(t.db, cid, pouch, { containerId: pack });
    updateItem(t.db, cid, rope, { containerId: pouch });
    expect(() => updateItem(t.db, cid, pack, { containerId: rope })).toThrow(/inside itself/);
    expect(() => updateItem(t.db, cid, pack, { containerId: pack })).toThrow(InventoryError);
    removeItem(t.db, cid, pouch);
    const left = items();
    expect(left).toHaveLength(2);
    expect(left.find((i) => i.customName === 'Rope')!.containerId).toBeNull();
  });

  it('reports a missing item', () => {
    expect(() => updateItem(t.db, cid, 'nope', { quantity: 2 })).toThrow(/no longer exists/);
  });
});

describe('coins', () => {
  it('stores whole, non-negative amounts', () => {
    setCoins(t.db, cid, { cp: 5, sp: -3, ep: 0, gp: 12.9, pp: 1 });
    const c = getAggregate(t.db, cid)!.character;
    expect([c.cp, c.sp, c.ep, c.gp, c.pp]).toEqual([5, 0, 0, 12, 1]);
  });
});
