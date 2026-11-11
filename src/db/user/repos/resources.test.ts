/** @jest-environment node */
import { eq } from 'drizzle-orm';

import { setIdGenerator } from '@/domain/ids';
import { planLongRest, planShortRest, type RestState } from '@/rules/rest';
import { createTestUserDb, type TestUserDb } from '@/test/db';

import { createCharacter, getAggregate, updateCharacter } from './characters';
import { setClock } from './common';
import { applyRest, setResource } from './resources';
import { setConcentration, setSlotUsed } from './spells';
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
    name: 'Brannoc',
    raceRef: 'srd:human',
    classes: [{ classRef: 'srd:fighter', level: 5 }],
    abilities: { str: 15, dex: 12, con: 14, int: 8, wis: 10, cha: 10 },
  } as never);
});
afterEach(() => {
  setClock();
  setIdGenerator();
  t.sqlite.close();
});

const agg = () => getAggregate(t.db, cid)!;
const defs = [
  { key: 'action-surge', name: 'Action Surge', resetOn: 'short' as const },
  { key: 'indomitable', name: 'Indomitable', resetOn: 'long' as const },
];
const stateFrom = (over: Partial<RestState> = {}): RestState => ({
  hp: { current: 20, max: 44, temp: 3 },
  exhaustion: 2,
  deathSuccess: 1,
  deathFail: 2,
  hitDice: [{ classIndex: 'fighter', die: 10, total: 5, used: 4 }],
  resources: [
    {
      key: 'action-surge',
      name: 'Action Surge',
      max: 1,
      current: 0,
      resetOn: 'short',
      classIndex: 'fighter',
    },
    {
      key: 'indomitable',
      name: 'Indomitable',
      max: 1,
      current: 0,
      resetOn: 'long',
      classIndex: 'fighter',
    },
  ],
  slotsUsed: { standard: 0, pact: 0 },
  concentration: null,
  ...over,
});

describe('resources', () => {
  it('creates the row on first use and updates it afterwards', () => {
    setResource(t.db, cid, defs[0]!, 0);
    setResource(t.db, cid, defs[0]!, 1);
    setResource(t.db, cid, defs[1]!, -4);
    const rows = agg().resources;
    expect(rows).toHaveLength(2);
    expect(rows.find((r) => r.key === 'action-surge')).toMatchObject({
      current: 1,
      resetOn: 'short',
      sourceRef: 'auto',
    });
    expect(rows.find((r) => r.key === 'indomitable')!.current).toBe(0);
  });
});

describe('applyRest', () => {
  beforeEach(() => {
    updateCharacter(t.db, cid, {
      hpCurrent: 20,
      hpTemp: 3,
      exhaustion: 2,
      deathSuccess: 1,
      deathFail: 2,
    });
    t.sqlite
      .prepare('update character_classes set hit_dice_used = 4 where character_id = ?')
      .run(cid);
    setSlotUsed(t.db, cid, { kind: 'standard', level: 1 }, 2);
    setSlotUsed(t.db, cid, { kind: 'pact', level: 2 }, 1);
    setConcentration(t.db, cid, 'srd:bless');
  });

  it('a short rest heals, spends hit dice, restores short resources and pact slots only', () => {
    const plan = planShortRest(
      stateFrom({ concentration: 'srd:bless' }),
      [{ classIndex: 'fighter', roll: 6 }],
      2,
    );
    applyRest(t.db, cid, 'short', plan, defs);
    const a = agg();
    expect(a.character.hpCurrent).toBe(28);
    expect(a.character.hpTemp).toBe(3);
    expect(a.classes[0]!.hitDiceUsed).toBe(5);
    expect(a.resources.find((r) => r.key === 'action-surge')!.current).toBe(1);
    expect(a.resources.find((r) => r.key === 'indomitable')).toBeUndefined();
    expect(a.slotUsage.find((s) => s.kind === 'pact')!.used).toBe(0);
    expect(a.slotUsage.find((s) => s.kind === 'standard')!.used).toBe(2);
    expect(a.character.exhaustion).toBe(2);
    expect(a.character.concentrationSpellRef).toBe('srd:bless');
    const log = t.db.select().from(activityLog).where(eq(activityLog.characterId, cid)).all();
    expect(log.map((l) => l.type)).toEqual(['short_rest']);
  });

  it('a long rest restores everything and logs it', () => {
    const plan = planLongRest(
      stateFrom({ slotsUsed: { standard: 2, pact: 1 }, concentration: 'srd:bless' }),
    );
    applyRest(t.db, cid, 'long', plan, defs);
    const a = agg();
    expect(a.character).toMatchObject({
      hpCurrent: 44,
      hpTemp: 0,
      exhaustion: 1,
      deathSuccess: 0,
      deathFail: 0,
      concentrationSpellRef: null,
    });
    expect(a.classes[0]!.hitDiceUsed).toBe(2); // 5 total, half = 2 regained from 4 used
    expect(a.resources.map((r) => [r.key, r.current]).sort()).toEqual([
      ['action-surge', 1],
      ['indomitable', 1],
    ]);
    expect(a.slotUsage.every((s) => s.used === 0)).toBe(true);
    const log = t.db.select().from(activityLog).where(eq(activityLog.characterId, cid)).all();
    expect(log[0]).toMatchObject({ type: 'long_rest' });
    expect((log[0]!.payload as { healed: number }).healed).toBe(24);
  });
});
