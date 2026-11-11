import {
  canCast,
  concentrationDC,
  consumeSlot,
  needsConcentrationReplace,
  restoreSlot,
  upcastLevels,
  validSlots,
  type SlotState,
} from './casting';
import { canPrepareMore, preparedLimit, preparedOverflow } from './prepared';
import { MULTICLASS_SLOTS, casterKind, casterLevel, computeSlots, type SlotClass } from './slots';

const cls = (
  classIndex: string,
  level: number,
  spellSlots: number[] | null = null,
  subclassIndex: string | null = null,
): SlotClass => ({ classIndex, subclassIndex, level, spellSlots });

const state = (
  total: number[],
  used: number[] = [],
  pact: SlotState['pact'] = null,
): SlotState => ({
  total: [...total, ...Array<number>(9 - total.length).fill(0)],
  used: [...used, ...Array<number>(9 - used.length).fill(0)],
  pact,
});

describe('caster kinds and caster level', () => {
  it('classifies classes', () => {
    expect(casterKind('wizard')).toBe('full');
    expect(casterKind('paladin')).toBe('half');
    expect(casterKind('warlock')).toBe('pact');
    expect(casterKind('fighter')).toBe('none');
    expect(casterKind('fighter', 'champion')).toBe('none');
    expect(casterKind('fighter', 'eldritch-knight')).toBe('third');
    expect(casterKind('rogue', 'arcane-trickster')).toBe('third');
  });

  it('rounds half and third casters down per class', () => {
    expect(casterLevel([cls('paladin', 3), cls('ranger', 3)])).toBe(2);
    expect(casterLevel([cls('fighter', 8, null, 'eldritch-knight'), cls('wizard', 1)])).toBe(3);
    expect(casterLevel([cls('barbarian', 5), cls('warlock', 5)])).toBe(0);
  });

  it('caps the caster level at 20', () => {
    expect(casterLevel([cls('wizard', 20), cls('cleric', 5)])).toBe(20);
  });
});

describe('computeSlots', () => {
  it('Paladin 2 / Sorcerer 3: caster level 4, slots 4/3', () => {
    const r = computeSlots([cls('paladin', 2, [2]), cls('sorcerer', 3, [4, 2])]);
    expect(r.casterLevel).toBe(4);
    expect(r.standard).toEqual([4, 3, 0, 0, 0, 0, 0, 0, 0]);
    expect(r.pact).toBeNull();
  });

  it('Warlock 3 / Sorcerer 2: pact slots stay separate', () => {
    const r = computeSlots([cls('warlock', 3, [0, 2]), cls('sorcerer', 2, [3])]);
    expect(r.casterLevel).toBe(2);
    expect(r.standard).toEqual([3, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(r.pact).toEqual({ level: 2, count: 2 });
  });

  it('a single class uses its own table (ranger 5 differs from the multiclass formula)', () => {
    const r = computeSlots([cls('ranger', 5, [4, 2])]);
    expect(r.standard).toEqual([4, 2, 0, 0, 0, 0, 0, 0, 0]);
  });

  it('a single third caster without a table row falls back to its caster level', () => {
    const r = computeSlots([cls('fighter', 3, null, 'eldritch-knight')]);
    expect(r.standard[0]).toBe(2);
  });

  it('a warlock alone has only pact slots', () => {
    const r = computeSlots([cls('warlock', 11, [0, 0, 0, 0, 3])]);
    expect(r.standard.every((n) => n === 0)).toBe(true);
    expect(r.pact).toEqual({ level: 5, count: 3 });
  });

  it('non-casters have nothing, and a caster below its first slot has none', () => {
    expect(computeSlots([cls('barbarian', 5)])).toEqual({
      standard: [0, 0, 0, 0, 0, 0, 0, 0, 0],
      pact: null,
      casterLevel: 0,
    });
    expect(computeSlots([cls('paladin', 1, [0]), cls('fighter', 2)]).standard[0]).toBe(0);
  });

  it('a paladin and a ranger together use the multiclass table', () => {
    const r = computeSlots([cls('paladin', 4, [3]), cls('ranger', 4, [3])]);
    expect(r.casterLevel).toBe(4);
    expect(r.standard).toEqual([4, 3, 0, 0, 0, 0, 0, 0, 0]);
  });

  it('the multiclass table matches the Players Handbook and never shrinks', () => {
    expect(MULTICLASS_SLOTS).toHaveLength(20);
    expect(MULTICLASS_SLOTS[0]).toEqual([2, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(MULTICLASS_SLOTS[8]).toEqual([4, 3, 3, 3, 1, 0, 0, 0, 0]);
    expect(MULTICLASS_SLOTS[16]).toEqual([4, 3, 3, 3, 2, 1, 1, 1, 1]);
    expect(MULTICLASS_SLOTS[19]).toEqual([4, 3, 3, 3, 3, 2, 2, 1, 1]);
    const sum = (r: readonly number[]) => r.reduce((a, b) => a + b, 0);
    for (let l = 1; l < 20; l++) {
      expect(sum(MULTICLASS_SLOTS[l]!)).toBeGreaterThanOrEqual(sum(MULTICLASS_SLOTS[l - 1]!));
    }
    // Two full casters at every combined level read the table row for that level.
    for (let l = 2; l <= 20; l++) {
      const r = computeSlots([cls('wizard', l - 1), cls('cleric', 1)]);
      expect(r.standard).toEqual(MULTICLASS_SLOTS[l - 1]);
    }
  });
});

describe('casting', () => {
  it('cantrips are free', () => {
    expect(canCast(state([]), { level: 0 })).toEqual({ ok: true, slot: null });
  });

  it('uses the lowest valid slot, skipping empty levels (upcasting)', () => {
    const s = state([2, 1], [2, 0]);
    expect(canCast(s, { level: 1 }).slot).toEqual({ kind: 'standard', level: 2 });
    expect(upcastLevels(s, 1)).toEqual([2]);
  });

  it('refuses when no slot is left', () => {
    const r = canCast(state([1], [1]), { level: 1 });
    expect(r).toEqual({ ok: false, reason: 'no-slot', slot: null });
    expect(canCast(state([1]), { level: 3 }).ok).toBe(false);
  });

  it('a chosen slot must be valid for the spell', () => {
    const s = state([2, 2, 1], [0, 2, 0]);
    expect(canCast(s, { level: 2 }, { slot: { kind: 'standard', level: 3 } }).ok).toBe(true);
    expect(canCast(s, { level: 2 }, { slot: { kind: 'standard', level: 2 } })).toMatchObject({
      ok: false,
      reason: 'invalid-slot',
    });
    expect(canCast(s, { level: 2 }, { slot: { kind: 'standard', level: 1 } }).ok).toBe(false);
  });

  it('rituals can be cast without a slot, only if the spell is a ritual', () => {
    const empty = state([1], [1]);
    expect(canCast(empty, { level: 1, ritual: true }, { asRitual: true })).toEqual({
      ok: true,
      slot: null,
    });
    expect(canCast(empty, { level: 1, ritual: false }, { asRitual: true }).ok).toBe(false);
  });

  it('prefers a Pact slot over a standard slot of the same level', () => {
    const s = state([0, 2], [], { level: 2, count: 2, used: 0 });
    expect(validSlots(s, 1).map((x) => x.kind)).toEqual(['pact', 'standard']);
    const once = consumeSlot(s, { kind: 'pact', level: 2 });
    expect(once.pact!.used).toBe(1);
    const twice = consumeSlot(once, { kind: 'pact', level: 2 });
    expect(twice.pact!.used).toBe(2);
    expect(() => consumeSlot(twice, { kind: 'pact', level: 2 })).toThrow();
    expect(validSlots(twice, 1).map((x) => x.kind)).toEqual(['standard']);
  });

  it('a Pact slot is not usable for a spell above its level', () => {
    const s = state([], [], { level: 2, count: 2, used: 0 });
    expect(canCast(s, { level: 3 }).ok).toBe(false);
    expect(canCast(s, { level: 1 }).slot).toEqual({ kind: 'pact', level: 2 });
  });

  it('consumes and restores slots without mutating the input', () => {
    const s = state([3], [1]);
    const next = consumeSlot(s, { kind: 'standard', level: 1 });
    expect(next.used[0]).toBe(2);
    expect(s.used[0]).toBe(1);
    expect(restoreSlot(next, { kind: 'standard', level: 1 }).used[0]).toBe(1);
    expect(restoreSlot(state([3]), { kind: 'standard', level: 1 }).used[0]).toBe(0);
    expect(() => consumeSlot(state([1], [1]), { kind: 'standard', level: 1 })).toThrow();
    expect(restoreSlot(s, { kind: 'pact', level: 2 })).toBe(s);
    const pactState = state([], [], { level: 1, count: 2, used: 1 });
    expect(restoreSlot(pactState, { kind: 'pact', level: 1 }).pact!.used).toBe(0);
  });
});

describe('concentration', () => {
  it('DC is 10 or half the damage, whichever is higher', () => {
    expect(concentrationDC(0)).toBe(10);
    expect(concentrationDC(7)).toBe(10);
    expect(concentrationDC(21)).toBe(10);
    expect(concentrationDC(22)).toBe(11);
    expect(concentrationDC(45)).toBe(22);
    expect(concentrationDC(-5)).toBe(10);
  });

  it('casting a concentration spell replaces the current one', () => {
    const bless = 'srd:bless';
    expect(needsConcentrationReplace(null, { concentration: true, ref: bless })).toBe(false);
    expect(needsConcentrationReplace(bless, { concentration: true, ref: 'srd:haste' })).toBe(true);
    expect(needsConcentrationReplace(bless, { concentration: true, ref: bless })).toBe(false);
    expect(needsConcentrationReplace(bless, { concentration: false, ref: 'srd:cure' })).toBe(false);
  });
});

describe('prepared spells', () => {
  it('cleric, druid, wizard: ability modifier + level (min 1)', () => {
    const cleric = {
      classIndex: 'cleric',
      style: 'prepared',
      classLevel: 5,
      abilityMod: 3,
    } as const;
    expect(preparedLimit(cleric)).toBe(8);
    expect(
      preparedLimit({ classIndex: 'wizard', style: 'spellbook', classLevel: 1, abilityMod: -2 }),
    ).toBe(1);
  });

  it('paladin: ability modifier + half the level', () => {
    const base = { classIndex: 'paladin', style: 'prepared' } as const;
    expect(preparedLimit({ ...base, classLevel: 5, abilityMod: 3 })).toBe(5);
    expect(preparedLimit({ ...base, classLevel: 1, abilityMod: 0 })).toBe(1);
  });

  it('known casters do not prepare', () => {
    expect(
      preparedLimit({ classIndex: 'sorcerer', style: 'known', classLevel: 5, abilityMod: 3 }),
    ).toBeNull();
    expect(
      preparedLimit({ classIndex: 'fighter', style: null, classLevel: 5, abilityMod: 3 }),
    ).toBeNull();
  });

  it('respects the limit, ignoring always-prepared spells', () => {
    expect(canPrepareMore({ limit: 4, prepared: 3 })).toBe(true);
    expect(canPrepareMore({ limit: 4, prepared: 4 })).toBe(false);
    expect(canPrepareMore({ limit: 4, prepared: 6, alwaysPrepared: 2 })).toBe(false);
    expect(canPrepareMore({ limit: 4, prepared: 5, alwaysPrepared: 2 })).toBe(true);
    expect(canPrepareMore({ limit: null, prepared: 99 })).toBe(true);
    expect(preparedOverflow({ limit: 4, prepared: 7, alwaysPrepared: 1 })).toBe(2);
    expect(preparedOverflow({ limit: 4, prepared: 3 })).toBe(0);
    expect(preparedOverflow({ limit: null, prepared: 3 })).toBe(0);
  });
});
