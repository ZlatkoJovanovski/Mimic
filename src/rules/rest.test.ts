import { averageRoll, planLongRest, planShortRest, type RestState } from './rest';
import { defaultResources, resolveResources, resetsOn, type ResourceClassInput } from './resources';

const mods = { str: 0, dex: 0, con: 2, int: 0, wis: 0, cha: 3 };

const state = (over: Partial<RestState> = {}): RestState => ({
  hp: { current: 10, max: 30, temp: 0 },
  exhaustion: 0,
  deathSuccess: 0,
  deathFail: 0,
  hitDice: [{ classIndex: 'fighter', die: 10, total: 5, used: 0 }],
  resources: [],
  slotsUsed: { standard: 0, pact: 0 },
  concentration: null,
  ...over,
});

const cls = (
  classIndex: string,
  level: number,
  classSpecific: Record<string, unknown> | null = null,
): ResourceClassInput => ({ classIndex, level, classSpecific });

describe('defaultResources', () => {
  const find = (defs: ReturnType<typeof defaultResources>, key: string) =>
    defs.find((d) => d.key === key);

  it('reads maximums from the class tables', () => {
    expect(
      find(defaultResources([cls('barbarian', 3, { rage_count: 3 })], mods), 'rage'),
    ).toMatchObject({
      max: 3,
      resetOn: 'long',
    });
    expect(find(defaultResources([cls('monk', 5, { ki_points: 5 })], mods), 'ki')).toMatchObject({
      max: 5,
      resetOn: 'short',
    });
    expect(
      find(defaultResources([cls('sorcerer', 4, { sorcery_points: 4 })], mods), 'sorcery-points'),
    ).toMatchObject({ max: 4, resetOn: 'long' });
    expect(
      find(
        defaultResources([cls('fighter', 17, { action_surges: 2, indomitable_uses: 2 })], mods),
        'action-surge',
      ),
    ).toMatchObject({ max: 2, resetOn: 'short' });
  });

  it('skips resources the class does not have yet', () => {
    const fighter1 = defaultResources(
      [cls('fighter', 1, { action_surges: 0, indomitable_uses: 0 })],
      mods,
    );
    expect(fighter1.map((d) => d.key)).toEqual(['second-wind']);
    expect(defaultResources([cls('monk', 1, { ki_points: 0 })], mods)).toEqual([]);
    expect(defaultResources([cls('druid', 1)], mods)).toEqual([]);
    expect(find(defaultResources([cls('druid', 2)], mods), 'wild-shape')).toMatchObject({ max: 2 });
    expect(defaultResources([cls('rogue', 5), cls('ranger', 5)], mods)).toEqual([]);
  });

  it('level 20 barbarian has unlimited rage, so no tracker', () => {
    expect(defaultResources([cls('barbarian', 20, { rage_count: 9999 })], mods)).toEqual([]);
  });

  it('bardic inspiration uses the Charisma modifier and returns on a short rest from level 5', () => {
    expect(find(defaultResources([cls('bard', 3)], mods), 'bardic-inspiration')).toMatchObject({
      max: 3,
      resetOn: 'long',
    });
    expect(find(defaultResources([cls('bard', 5)], mods), 'bardic-inspiration')).toMatchObject({
      resetOn: 'short',
    });
    expect(
      find(defaultResources([cls('bard', 1)], { ...mods, cha: -1 }), 'bardic-inspiration')!.max,
    ).toBe(1);
  });

  it('paladin: Lay on Hands pool and Divine Sense', () => {
    const defs = defaultResources([cls('paladin', 4)], mods);
    expect(find(defs, 'lay-on-hands')!.max).toBe(20);
    expect(find(defs, 'divine-sense')!.max).toBe(4);
  });

  it('cleric Channel Divinity and wizard Arcane Recovery', () => {
    expect(
      find(
        defaultResources([cls('cleric', 6, { channel_divinity_charges: 2 })], mods),
        'channel-divinity',
      )!.max,
    ).toBe(2);
    expect(find(defaultResources([cls('wizard', 1)], mods), 'arcane-recovery')).toMatchObject({
      max: 1,
      resetOn: 'long',
    });
  });

  it('a multiclass character gets resources from each class', () => {
    const defs = defaultResources(
      [cls('fighter', 2, { action_surges: 1 }), cls('wizard', 1)],
      mods,
    );
    expect(defs.map((d) => d.key)).toEqual(['second-wind', 'action-surge', 'arcane-recovery']);
  });
});

describe('resolveResources', () => {
  const defs = defaultResources([cls('monk', 5, { ki_points: 5 })], mods);

  it('unused resources are full; saved values are clamped to the maximum', () => {
    expect(resolveResources(defs, [])[0]).toMatchObject({ current: 5, max: 5 });
    expect(resolveResources(defs, [{ key: 'ki', current: 2, maxOverride: null }])[0]!.current).toBe(
      2,
    );
    expect(resolveResources(defs, [{ key: 'ki', current: 9, maxOverride: null }])[0]!.current).toBe(
      5,
    );
    expect(resolveResources(defs, [{ key: 'ki', current: 4, maxOverride: 3 }])[0]).toMatchObject({
      max: 3,
      current: 3,
    });
  });

  it('long rests restore short-rest resources too', () => {
    expect(resetsOn({ resetOn: 'short' }, 'short')).toBe(true);
    expect(resetsOn({ resetOn: 'long' }, 'short')).toBe(false);
    expect(resetsOn({ resetOn: 'short' }, 'long')).toBe(true);
    expect(resetsOn({ resetOn: 'long' }, 'long')).toBe(true);
  });
});

describe('short rest', () => {
  it('heals die result plus Constitution for each hit die spent', () => {
    const plan = planShortRest(
      state(),
      [
        { classIndex: 'fighter', roll: 6 },
        { classIndex: 'fighter', roll: 4 },
      ],
      2,
    );
    expect(plan.patch.hpCurrent).toBe(10 + 8 + 6);
    expect(plan.patch.hitDiceUsed).toEqual({ fighter: 2 });
    expect(plan.healed).toBe(14);
    expect(plan.changes).toContainEqual({ kind: 'hitDice', spent: 2 });
    expect(plan.changes).toContainEqual({ kind: 'hp', from: 10, to: 24 });
  });

  it('never heals above the maximum, and a negative result heals 0', () => {
    expect(
      planShortRest(
        state(),
        [
          { classIndex: 'fighter', roll: 10 },
          { classIndex: 'fighter', roll: 10 },
          { classIndex: 'fighter', roll: 10 },
        ],
        5,
      ).patch.hpCurrent,
    ).toBe(30);
    expect(planShortRest(state(), [{ classIndex: 'fighter', roll: 1 }], -3).patch.hpCurrent).toBe(
      10,
    );
  });

  it('cannot spend more dice than are left', () => {
    const s = state({ hitDice: [{ classIndex: 'fighter', die: 10, total: 2, used: 1 }] });
    const plan = planShortRest(
      s,
      [
        { classIndex: 'fighter', roll: 5 },
        { classIndex: 'fighter', roll: 5 },
        { classIndex: 'wizard', roll: 5 },
      ],
      0,
    );
    expect(plan.patch.hitDiceUsed).toEqual({ fighter: 2 });
    expect(plan.patch.hpCurrent).toBe(15);
  });

  it('restores short-rest resources and Pact Magic, not long-rest ones or normal slots', () => {
    const s = state({
      resources: [
        { key: 'ki', name: 'Ki points', max: 5, current: 1, resetOn: 'short', classIndex: 'monk' },
        { key: 'rage', name: 'Rage', max: 3, current: 0, resetOn: 'long', classIndex: 'barbarian' },
      ],
      slotsUsed: { standard: 3, pact: 2 },
    });
    const plan = planShortRest(s, [], 0);
    expect(plan.patch.resources).toEqual({ ki: 5 });
    expect(plan.patch.resetPactSlots).toBe(true);
    expect(plan.patch.resetStandardSlots).toBe(false);
    expect(plan.changes).toContainEqual({ kind: 'pactSlots' });
    expect(plan.changes.some((c) => c.kind === 'slots')).toBe(false);
  });

  it('does not touch exhaustion or concentration, and clears death saves when healed from 0', () => {
    const s = state({
      exhaustion: 2,
      concentration: 'srd:bless',
      hp: { current: 0, max: 30, temp: 0 },
      deathFail: 2,
    });
    const plan = planShortRest(s, [{ classIndex: 'fighter', roll: 5 }], 1);
    expect(plan.patch.exhaustion).toBe(2);
    expect(plan.patch.concentration).toBe('srd:bless');
    expect(plan.patch.deathFail).toBe(0);
    const stay = planShortRest(s, [], 0);
    expect(stay.patch.deathFail).toBe(2);
  });

  it('average roll is half the die plus one', () => {
    expect([6, 8, 10, 12].map(averageRoll)).toEqual([4, 5, 6, 7]);
  });
});

describe('long rest', () => {
  it('restores hit points, ends temporary hit points and clears death saves', () => {
    const plan = planLongRest(
      state({ hp: { current: 3, max: 30, temp: 5 }, deathSuccess: 1, deathFail: 1 }),
    );
    expect(plan.patch).toMatchObject({ hpCurrent: 30, hpTemp: 0, deathSuccess: 0, deathFail: 0 });
    expect(plan.healed).toBe(27);
    expect(plan.changes).toContainEqual({ kind: 'tempHp', from: 5 });
    expect(plan.changes).toContainEqual({ kind: 'deathSaves' });
  });

  it('regains half the hit dice (minimum 1), largest first', () => {
    const s = state({
      hitDice: [
        { classIndex: 'wizard', die: 6, total: 3, used: 3 },
        { classIndex: 'fighter', die: 10, total: 3, used: 3 },
      ],
    });
    const plan = planLongRest(s);
    expect(plan.patch.hitDiceUsed).toEqual({ fighter: 0, wizard: 3 });
    expect(plan.changes).toContainEqual({ kind: 'hitDiceRestored', count: 3 });
    const one = planLongRest(
      state({ hitDice: [{ classIndex: 'fighter', die: 10, total: 1, used: 1 }] }),
    );
    expect(one.patch.hitDiceUsed).toEqual({ fighter: 0 });
  });

  it('only restores what was used', () => {
    const s = state({ hitDice: [{ classIndex: 'fighter', die: 10, total: 10, used: 2 }] });
    expect(planLongRest(s).patch.hitDiceUsed).toEqual({ fighter: 0 });
    expect(planLongRest(s).changes).toContainEqual({ kind: 'hitDiceRestored', count: 2 });
  });

  it('restores all resources and slots, drops one exhaustion level and ends concentration', () => {
    const s = state({
      exhaustion: 2,
      concentration: 'srd:bless',
      slotsUsed: { standard: 2, pact: 1 },
      resources: [
        { key: 'rage', name: 'Rage', max: 3, current: 0, resetOn: 'long', classIndex: 'barbarian' },
        { key: 'ki', name: 'Ki', max: 5, current: 5, resetOn: 'short', classIndex: 'monk' },
      ],
    });
    const plan = planLongRest(s);
    expect(plan.patch.resources).toEqual({ rage: 3 });
    expect(plan.patch).toMatchObject({
      exhaustion: 1,
      concentration: null,
      resetStandardSlots: true,
      resetPactSlots: true,
    });
    expect(plan.changes).toContainEqual({ kind: 'exhaustion', from: 2, to: 1 });
    expect(plan.changes).toContainEqual({ kind: 'slots' });
    expect(plan.changes).toContainEqual({ kind: 'concentration' });
    expect(planLongRest(state()).patch.exhaustion).toBe(0);
  });

  it('a character who is already fresh has nothing to report', () => {
    const plan = planLongRest(state({ hp: { current: 30, max: 30, temp: 0 } }));
    expect(plan.changes).toEqual([]);
  });
});
