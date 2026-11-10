import {
  applyDamage,
  applyHealing,
  deathSaveOutcome,
  hpStatus,
  rollDeathSave,
  setDeathSaves,
  setTempHp,
  type HpState,
} from './death-saves';

const hp = (over: Partial<HpState> = {}): HpState => ({
  current: 20,
  temp: 0,
  max: 20,
  deathSuccess: 0,
  deathFail: 0,
  ...over,
});

describe('status', () => {
  it('derives ok, dying, stable and dead', () => {
    expect(hpStatus(hp())).toBe('ok');
    expect(hpStatus(hp({ current: 0 }))).toBe('dying');
    expect(hpStatus(hp({ current: 0, deathSuccess: 3 }))).toBe('stable');
    expect(hpStatus(hp({ current: 0, deathFail: 3 }))).toBe('dead');
  });
});

describe('damage', () => {
  it('reduces current HP', () => {
    expect(applyDamage(hp(), 7)).toMatchObject({ current: 13, temp: 0 });
  });

  it('hits temporary HP first and carries the rest over', () => {
    expect(applyDamage(hp({ temp: 5 }), 3)).toMatchObject({ current: 20, temp: 2 });
    expect(applyDamage(hp({ temp: 5 }), 5)).toMatchObject({ current: 20, temp: 0 });
    expect(applyDamage(hp({ temp: 5 }), 8)).toMatchObject({ current: 17, temp: 0 });
  });

  it('ignores zero, negative and damage to the dead', () => {
    expect(applyDamage(hp(), 0)).toEqual(hp());
    expect(applyDamage(hp(), -4)).toEqual(hp());
    const dead = hp({ current: 0, deathFail: 3 });
    expect(applyDamage(dead, 10)).toEqual(dead);
  });

  it('dropping to exactly 0 starts death saves at 0/0', () => {
    const s = applyDamage(hp({ current: 6, deathSuccess: 2, deathFail: 1 }), 6);
    expect(s).toMatchObject({ current: 0, deathSuccess: 0, deathFail: 0 });
    expect(hpStatus(s)).toBe('dying');
  });

  it('falls to 0 (not below) when damage exceeds current HP but not massively', () => {
    // 6 HP left, max 20, 15 damage: 9 over the line, below the 20 needed for instant death
    expect(applyDamage(hp({ current: 6 }), 15)).toMatchObject({ current: 0, deathFail: 0 });
    // Overflow of 19 is still not enough
    expect(hpStatus(applyDamage(hp({ current: 6 }), 25))).toBe('dying');
  });

  it('massive damage: remaining damage equal to the maximum kills instantly', () => {
    const s = applyDamage(hp({ current: 6 }), 26); // 20 over
    expect(hpStatus(s)).toBe('dead');
    expect(s.current).toBe(0);
    // Temporary HP reduce the damage that counts.
    expect(hpStatus(applyDamage(hp({ current: 6, temp: 10 }), 26))).toBe('dying'); // 16 gets through, 10 over
  });

  it('damage at 0 HP is a death save failure, two for a critical hit', () => {
    expect(applyDamage(hp({ current: 0 }), 3)).toMatchObject({ deathFail: 1 });
    expect(applyDamage(hp({ current: 0, deathFail: 1 }), 3, { critical: true })).toMatchObject({
      deathFail: 3,
    });
    expect(hpStatus(applyDamage(hp({ current: 0, deathFail: 2 }), 3))).toBe('dead');
  });

  it('damage at 0 HP equal to the maximum is instant death', () => {
    expect(hpStatus(applyDamage(hp({ current: 0 }), 20))).toBe('dead');
    expect(hpStatus(applyDamage(hp({ current: 0 }), 19))).toBe('dying');
  });

  it('a stable character who is hurt starts dying again', () => {
    const s = applyDamage(hp({ current: 0, deathSuccess: 3 }), 2);
    expect(s).toMatchObject({ deathSuccess: 0, deathFail: 1 });
    expect(hpStatus(s)).toBe('dying');
  });

  it('absorbs everything with temp HP while at 0 HP', () => {
    expect(applyDamage(hp({ current: 0, temp: 5 }), 4)).toMatchObject({ temp: 1, deathFail: 0 });
  });
});

describe('healing and temporary HP', () => {
  it('heals up to the maximum', () => {
    expect(applyHealing(hp({ current: 5 }), 100).current).toBe(20);
    expect(applyHealing(hp({ current: 5 }), 4).current).toBe(9);
  });

  it('healing from 0 clears death saves; the dead are not healed', () => {
    expect(applyHealing(hp({ current: 0, deathSuccess: 2, deathFail: 2 }), 1)).toMatchObject({
      current: 1,
      deathSuccess: 0,
      deathFail: 0,
    });
    const dead = hp({ current: 0, deathFail: 3 });
    expect(applyHealing(dead, 10)).toEqual(dead);
    expect(applyHealing(hp(), 0)).toEqual(hp());
  });

  it('temporary HP do not stack: the higher value is kept', () => {
    expect(setTempHp(hp({ temp: 5 }), 3).temp).toBe(5);
    expect(setTempHp(hp({ temp: 5 }), 8).temp).toBe(8);
    expect(setTempHp(hp(), -2).temp).toBe(0);
  });
});

describe('death saving throws', () => {
  const dying = (over: Partial<HpState> = {}) => hp({ current: 0, ...over });

  it('classifies rolls', () => {
    expect([1, 2, 9, 10, 11, 19, 20].map(deathSaveOutcome)).toEqual([
      'critical-failure',
      'failure',
      'failure',
      'success',
      'success',
      'success',
      'critical-success',
    ]);
  });

  it('10 or higher succeeds, below 10 fails', () => {
    expect(rollDeathSave(dying(), 10)).toMatchObject({ deathSuccess: 1, deathFail: 0 });
    expect(rollDeathSave(dying(), 9)).toMatchObject({ deathSuccess: 0, deathFail: 1 });
  });

  it('a natural 1 is two failures and a natural 20 revives with 1 HP', () => {
    expect(rollDeathSave(dying({ deathFail: 1 }), 1)).toMatchObject({ deathFail: 3 });
    expect(hpStatus(rollDeathSave(dying({ deathFail: 1 }), 1))).toBe('dead');
    expect(rollDeathSave(dying({ deathSuccess: 2, deathFail: 2 }), 20)).toMatchObject({
      current: 1,
      deathSuccess: 0,
      deathFail: 0,
    });
  });

  it('three successes make the character stable', () => {
    const s = rollDeathSave(dying({ deathSuccess: 2 }), 15);
    expect(hpStatus(s)).toBe('stable');
  });

  it('does nothing unless the character is dying', () => {
    expect(rollDeathSave(hp(), 5)).toEqual(hp());
    const stable = dying({ deathSuccess: 3 });
    expect(rollDeathSave(stable, 2)).toEqual(stable);
    const dead = dying({ deathFail: 3 });
    expect(rollDeathSave(dead, 20)).toEqual(dead);
  });

  it('manual adjustment is clamped to 0-3', () => {
    expect(setDeathSaves(dying(), 5, -1)).toMatchObject({ deathSuccess: 3, deathFail: 0 });
  });
});
