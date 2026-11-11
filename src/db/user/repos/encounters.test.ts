/** @jest-environment node */
import { eq } from 'drizzle-orm';

import { setIdGenerator } from '@/domain/ids';
import { createTestUserDb, type TestUserDb } from '@/test/db';

import { createCharacter, getAggregate, updateCharacter } from './characters';
import { setClock } from './common';
import {
  addCombatants,
  advanceTurn,
  changeHp,
  createEncounter,
  endEncounter,
  EncounterError,
  getEncounter,
  listEncounters,
  removeCombatant,
  startEncounter,
  updateCombatant,
} from './encounters';
import { activityLog } from '../schema';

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

const names = (id: string) => getEncounter(t.db, id)!.combatants.map((c) => c.name);
const monster = (name: string, initiative: number | null, over = {}) => ({
  kind: 'monster' as const,
  name,
  initiative,
  hpMax: 10,
  ac: 12,
  ...over,
});

describe('encounters', () => {
  it('creates, lists and deletes encounters', () => {
    const id = createEncounter(t.db, { name: 'Goblin ambush' });
    expect(listEncounters(t.db).map((e) => e.name)).toEqual(['Goblin ambush']);
    expect(getEncounter(t.db, id)!.encounter).toMatchObject({ status: 'setup', round: 1 });
    expect(() => createEncounter(t.db, { name: '  ' })).toThrow(EncounterError);
  });

  it('returns combatants in turn order with ties broken by bonus then insertion', () => {
    const id = createEncounter(t.db, { name: 'E' });
    addCombatants(t.db, id, [
      monster('Slow', 12),
      monster('Quick', 12, { initBonus: 3 }),
      monster('Same', 12),
      monster('Unrolled', null),
      monster('High', 19),
    ]);
    expect(names(id)).toEqual(['High', 'Quick', 'Slow', 'Same', 'Unrolled']);
  });
});

describe('turns and rounds', () => {
  let id: string;
  beforeEach(() => {
    id = createEncounter(t.db, { name: 'E' });
    addCombatants(t.db, id, [monster('A', 20), monster('B', 15), monster('C', 10)]);
  });

  it('will not start empty or twice', () => {
    expect(() => startEncounter(t.db, createEncounter(t.db, { name: 'Empty' }))).toThrow(
      /Add combatants/,
    );
    startEncounter(t.db, id);
    expect(() => startEncounter(t.db, id)).toThrow(/already started/);
    expect(() => advanceTurn(t.db, createEncounter(t.db, { name: 'x' }), 'next')).toThrow(
      /not running/,
    );
  });

  it('advances through the order and into the next round, and back', () => {
    startEncounter(t.db, id);
    advanceTurn(t.db, id, 'next');
    advanceTurn(t.db, id, 'next');
    expect(getEncounter(t.db, id)!.encounter).toMatchObject({ round: 1, turnIndex: 2 });
    advanceTurn(t.db, id, 'next');
    expect(getEncounter(t.db, id)!.encounter).toMatchObject({ round: 2, turnIndex: 0 });
    advanceTurn(t.db, id, 'previous');
    expect(getEncounter(t.db, id)!.encounter).toMatchObject({ round: 1, turnIndex: 2 });
  });

  it('keeps the same combatant on turn when someone joins with a higher initiative', () => {
    startEncounter(t.db, id);
    advanceTurn(t.db, id, 'next'); // B
    addCombatants(t.db, id, [monster('Fast', 30)]);
    const view = getEncounter(t.db, id)!;
    expect(view.combatants[view.encounter.turnIndex]!.name).toBe('B');
  });

  it('keeps the same combatant on turn when initiative is changed', () => {
    startEncounter(t.db, id);
    advanceTurn(t.db, id, 'next'); // B
    const a = getEncounter(t.db, id)!.combatants.find((c) => c.name === 'A')!;
    updateCombatant(t.db, a.id, { initiative: 1 });
    const view = getEncounter(t.db, id)!;
    expect(view.combatants.map((c) => c.name)).toEqual(['B', 'C', 'A']);
    expect(view.combatants[view.encounter.turnIndex]!.name).toBe('B');
  });

  it('removing the active last combatant starts a new round; removing an earlier one keeps the turn', () => {
    startEncounter(t.db, id);
    advanceTurn(t.db, id, 'next');
    advanceTurn(t.db, id, 'next'); // C, last
    const [a, , c] = getEncounter(t.db, id)!.combatants;
    removeCombatant(t.db, a!.id); // earlier: C stays active
    let view = getEncounter(t.db, id)!;
    expect(view.combatants[view.encounter.turnIndex]!.name).toBe('C');
    removeCombatant(t.db, c!.id); // the active and last one
    view = getEncounter(t.db, id)!;
    expect(view.encounter).toMatchObject({ round: 2, turnIndex: 0 });
    expect(view.combatants.map((x) => x.name)).toEqual(['B']);
  });

  it('ending logs a summary and blocks further additions', () => {
    startEncounter(t.db, id);
    advanceTurn(t.db, id, 'next');
    const [a] = getEncounter(t.db, id)!.combatants;
    changeHp(t.db, a!.id, { type: 'damage', amount: 4 });
    endEncounter(t.db, id);
    endEncounter(t.db, id); // ending twice does not log twice
    expect(getEncounter(t.db, id)!.encounter.status).toBe('ended');
    const log = t.db.select().from(activityLog).where(eq(activityLog.encounterId, id)).all();
    expect(log).toHaveLength(1);
    expect(log[0]!.type).toBe('encounter_ended');
    const payload = log[0]!.payload as {
      rounds: number;
      combatants: { name: string; hpCurrent: number }[];
    };
    expect(payload.rounds).toBe(1);
    expect(payload.combatants.find((x) => x.name === 'A')!.hpCurrent).toBe(6);
    expect(() => addCombatants(t.db, id, [monster('Late', 1)])).toThrow(/has ended/);
  });
});

describe('hit points', () => {
  it('monsters take damage on temporary hit points first, heal to max, and update conditions', () => {
    const id = createEncounter(t.db, { name: 'E' });
    const [m] = addCombatants(t.db, id, [monster('Orc', 10, { hpMax: 15, hpTemp: 3 })]);
    changeHp(t.db, m!, { type: 'damage', amount: 8 });
    expect(getEncounter(t.db, id)!.combatants[0]).toMatchObject({ hpCurrent: 10, hpTemp: 0 });
    changeHp(t.db, m!, { type: 'heal', amount: 99 });
    expect(getEncounter(t.db, id)!.combatants[0]!.hpCurrent).toBe(15);
    changeHp(t.db, m!, { type: 'temp', amount: 5 });
    changeHp(t.db, m!, { type: 'temp', amount: 2 });
    expect(getEncounter(t.db, id)!.combatants[0]!.hpTemp).toBe(5);
    updateCombatant(t.db, m!, { conditions: ['srd:prone'], name: 'Big Orc', ac: 14 });
    expect(getEncounter(t.db, id)!.combatants[0]).toMatchObject({
      conditions: ['srd:prone'],
      name: 'Big Orc',
      ac: 14,
    });
  });

  describe('party members share hit points with their character sheet', () => {
    let cid: string;
    let encId: string;
    let comb: string;
    beforeEach(() => {
      cid = createCharacter(t.db, {
        name: 'Brannoc',
        raceRef: 'srd:human',
        classes: [{ classRef: 'srd:fighter', level: 1 }],
        abilities: { str: 15, dex: 12, con: 14, int: 8, wis: 10, cha: 10 },
      } as never);
      updateCharacter(t.db, cid, { hpCurrent: 12, hpTemp: 0 });
      encId = createEncounter(t.db, { name: 'E' });
      [comb] = addCombatants(t.db, encId, [
        {
          kind: 'character',
          ref: cid,
          name: 'Brannoc',
          initiative: 14,
          hpCurrent: 12,
          hpMax: 12,
          ac: 16,
        },
      ]);
    });

    it('damage in the tracker changes the character', () => {
      changeHp(t.db, comb!, { type: 'damage', amount: 5 });
      expect(getAggregate(t.db, cid)!.character.hpCurrent).toBe(7);
    });

    it('changes made on the character sheet show up in the tracker', () => {
      updateCharacter(t.db, cid, { hpCurrent: 3, hpTemp: 2 });
      expect(getEncounter(t.db, encId)!.combatants[0]).toMatchObject({ hpCurrent: 3, hpTemp: 2 });
    });

    it('uses the death saving throw rules: dropping to 0 starts them, damage at 0 fails one', () => {
      changeHp(t.db, comb!, { type: 'damage', amount: 12 });
      let c = getAggregate(t.db, cid)!.character;
      expect([c.hpCurrent, c.deathFail]).toEqual([0, 0]);
      changeHp(t.db, comb!, { type: 'damage', amount: 1 });
      c = getAggregate(t.db, cid)!.character;
      expect(c.deathFail).toBe(1);
      changeHp(t.db, comb!, { type: 'heal', amount: 4 });
      c = getAggregate(t.db, cid)!.character;
      expect([c.hpCurrent, c.deathFail]).toEqual([4, 0]);
    });
  });

  it('reports a missing combatant', () => {
    expect(() => changeHp(t.db, 'nope', { type: 'heal', amount: 1 })).toThrow(/no longer exists/);
    expect(() => updateCombatant(t.db, 'nope', { ac: 10 })).toThrow(/no longer exists/);
  });
});
