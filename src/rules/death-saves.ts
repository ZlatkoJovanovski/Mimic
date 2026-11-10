/** Hit point changes: damage, healing, temporary HP and death saving throws (PHB chapter 9). */

export interface HpState {
  current: number;
  temp: number;
  max: number;
  /** Death saving throws, 0-3 each. */
  deathSuccess: number;
  deathFail: number;
}

export type HpStatus = 'ok' | 'dying' | 'stable' | 'dead';

/** Three failures means dead; three successes at 0 HP means stable. */
export function hpStatus(s: HpState): HpStatus {
  if (s.deathFail >= 3) return 'dead';
  if (s.current > 0) return 'ok';
  return s.deathSuccess >= 3 ? 'stable' : 'dying';
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/**
 * Take damage. Temporary hit points absorb damage first.
 * - Dropping to 0 HP starts death saves (reset to 0/0), unless the damage left over after reaching
 *   0 equals or exceeds the maximum: that is instant death (massive damage).
 * - Damage at 0 HP is one failed death save (two for a critical hit); damage at least equal to the
 *   maximum is instant death.
 * - A dead character stays dead.
 */
export function applyDamage(
  s: HpState,
  amount: number,
  opts: { critical?: boolean } = {},
): HpState {
  if (amount <= 0 || hpStatus(s) === 'dead') return s;
  const absorbed = Math.min(s.temp, amount);
  const toHp = amount - absorbed;
  const next: HpState = { ...s, temp: s.temp - absorbed };
  if (toHp === 0) return next;

  const dead: HpState = { ...next, current: 0, deathFail: 3 };

  if (s.current > 0) {
    if (toHp < s.current) return { ...next, current: s.current - toHp };
    const overflow = toHp - s.current;
    if (overflow >= s.max) return dead; // massive damage: instant death
    return { ...next, current: 0, deathSuccess: 0, deathFail: 0 };
  }

  // Already at 0 HP.
  if (toHp >= s.max) return dead;
  const failures = opts.critical ? 2 : 1;
  // A stable character who takes damage starts dying again.
  if (hpStatus(s) === 'stable') return { ...next, deathSuccess: 0, deathFail: failures };
  return { ...next, deathFail: Math.min(3, s.deathFail + failures) };
}
/** Heal up to the maximum. Healing from 0 HP clears death saves. Dead characters are not healed. */
export function applyHealing(s: HpState, amount: number): HpState {
  if (amount <= 0 || hpStatus(s) === 'dead') return s;
  const current = clamp(s.current + amount, 0, s.max);
  return current > 0 ? { ...s, current, deathSuccess: 0, deathFail: 0 } : s;
}

/** Temporary HP do not stack: keep the higher of the old and new amounts. */
export function setTempHp(s: HpState, amount: number): HpState {
  return { ...s, temp: Math.max(s.temp, Math.max(0, amount)) };
}

export type DeathSaveOutcome = 'success' | 'failure' | 'critical-success' | 'critical-failure';

/** What a d20 death saving throw does: 10+ succeeds, 9 or less fails, 1 counts twice, 20 revives. */
export function deathSaveOutcome(roll: number): DeathSaveOutcome {
  if (roll === 20) return 'critical-success';
  if (roll === 1) return 'critical-failure';
  return roll >= 10 ? 'success' : 'failure';
}

/** Apply a death saving throw roll to a character at 0 HP. */
export function rollDeathSave(s: HpState, roll: number): HpState {
  if (hpStatus(s) !== 'dying') return s;
  switch (deathSaveOutcome(roll)) {
    case 'critical-success':
      return { ...s, current: Math.min(1, s.max), deathSuccess: 0, deathFail: 0 };
    case 'success':
      return { ...s, deathSuccess: Math.min(3, s.deathSuccess + 1) };
    case 'critical-failure':
      return { ...s, deathFail: Math.min(3, s.deathFail + 2) };
    default:
      return { ...s, deathFail: Math.min(3, s.deathFail + 1) };
  }
}

/** Manually adjust a death save counter (for tracking at the table). */
export function setDeathSaves(s: HpState, success: number, fail: number): HpState {
  return { ...s, deathSuccess: clamp(success, 0, 3), deathFail: clamp(fail, 0, 3) };
}
