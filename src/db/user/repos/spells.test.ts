/** @jest-environment node */
import { eq } from 'drizzle-orm';

import { newId, setIdGenerator } from '@/domain/ids';
import { createTestUserDb, type TestUserDb } from '@/test/db';

import { setClock } from './common';
import { createCharacter, getAggregate } from './characters';
import {
  addSpell,
  castSpell,
  removeSpell,
  setConcentration,
  setPrepared,
  setSlotUsed,
} from './spells';
import { activityLog } from '../schema';

let t: TestUserDb;
let cid: string;
let n = 0;

beforeEach(() => {
  t = createTestUserDb();
  n = 0;
  setClock(() => 1000 + n);
  setIdGenerator(() => `id${String(n++).padStart(5, '0')}`);
  cid = createCharacter(t.db, {
    name: 'Aelindra',
    raceRef: 'srd:elf',
    classes: [{ classRef: 'srd:wizard', level: 1 }],
    abilities: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 },
  } as never);
});
afterEach(() => {
  setClock();
  setIdGenerator();
  t.sqlite.close();
});

const agg = () => getAggregate(t.db, cid)!;

describe('character spells', () => {
  it('adds a spell once, prepares and removes it', () => {
    const id = addSpell(t.db, cid, { spellRef: 'srd:shield', classRef: 'srd:wizard' });
    expect(addSpell(t.db, cid, { spellRef: 'srd:shield', classRef: 'srd:wizard' })).toBe(id);
    expect(agg().spells).toHaveLength(1);
    expect(agg().spells[0]).toMatchObject({ prepared: 1, alwaysPrepared: 0 });
    setPrepared(t.db, cid, id, false);
    expect(agg().spells[0]!.prepared).toBe(0);
    removeSpell(t.db, cid, id);
    expect(agg().spells).toHaveLength(0);
  });

  it('keeps the same spell for two classes as separate entries', () => {
    addSpell(t.db, cid, { spellRef: 'srd:shield', classRef: 'srd:wizard' });
    addSpell(t.db, cid, { spellRef: 'srd:shield', classRef: 'srd:sorcerer', prepared: false });
    expect(agg().spells).toHaveLength(2);
  });
});

describe('slots and casting', () => {
  it('stores slot usage per kind and level, never below zero', () => {
    setSlotUsed(t.db, cid, { kind: 'standard', level: 1 }, 2);
    setSlotUsed(t.db, cid, { kind: 'pact', level: 1 }, 1);
    setSlotUsed(t.db, cid, { kind: 'standard', level: 1 }, 1);
    setSlotUsed(t.db, cid, { kind: 'standard', level: 2 }, -3);
    const rows = agg().slotUsage;
    expect(rows).toHaveLength(3);
    expect(rows.find((r) => r.kind === 'standard' && r.slotLevel === 1)!.used).toBe(1);
    expect(rows.find((r) => r.slotLevel === 2)!.used).toBe(0);
  });

  it('casting spends the slot, starts concentration and logs the cast', () => {
    castSpell(
      t.db,
      cid,
      {
        spellRef: 'srd:bless',
        spellName: 'Bless',
        spellLevel: 1,
        slot: { kind: 'standard', level: 2 },
        concentration: true,
      },
      1,
    );
    const a = agg();
    expect(a.slotUsage[0]).toMatchObject({ kind: 'standard', slotLevel: 2, used: 2 });
    expect(a.character.concentrationSpellRef).toBe('srd:bless');
    const log = t.db.select().from(activityLog).where(eq(activityLog.characterId, cid)).all();
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ type: 'cast' });
    expect(log[0]!.payload).toMatchObject({ name: 'Bless', level: 1, concentration: true });
  });

  it('a cantrip uses no slot and a non-concentration spell leaves concentration alone', () => {
    setConcentration(t.db, cid, 'srd:bless');
    castSpell(
      t.db,
      cid,
      {
        spellRef: 'srd:light',
        spellName: 'Light',
        spellLevel: 0,
        slot: null,
        concentration: false,
      },
      0,
    );
    expect(agg().slotUsage).toHaveLength(0);
    expect(agg().character.concentrationSpellRef).toBe('srd:bless');
    setConcentration(t.db, cid, null);
    expect(agg().character.concentrationSpellRef).toBeNull();
    expect(newId()).toBeTruthy();
  });
});
