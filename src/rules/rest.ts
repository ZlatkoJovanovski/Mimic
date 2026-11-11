/** Short and long rest: what is restored, as a patch plus a readable list of changes. */
import { resetsOn, type ResourceState } from './resources';

export interface HitDicePool {
  classIndex: string;
  die: number;
  /** Total hit dice of this class (its level). */
  total: number;
  used: number;
}

export interface RestState {
  hp: { current: number; max: number; temp: number };
  exhaustion: number;
  deathSuccess: number;
  deathFail: number;
  hitDice: HitDicePool[];
  resources: ResourceState[];
  /** Spell slots currently used, standard (all levels together) and Pact Magic. */
  slotsUsed: { standard: number; pact: number };
  concentration: string | null;
}

export interface RestPatch {
  hpCurrent: number;
  hpTemp: number;
  exhaustion: number;
  deathSuccess: number;
  deathFail: number;
  /** New used count per class index. */
  hitDiceUsed: Record<string, number>;
  /** New current value per resource key (only those that change). */
  resources: Record<string, number>;
  /** Clear usage of standard slots / Pact Magic slots. */
  resetStandardSlots: boolean;
  resetPactSlots: boolean;
  concentration: string | null;
}

export type RestChange =
  | { kind: 'hp'; from: number; to: number }
  | { kind: 'tempHp'; from: number }
  | { kind: 'hitDice'; spent: number }
  | { kind: 'hitDiceRestored'; count: number }
  | { kind: 'resource'; name: string; from: number; to: number }
  | { kind: 'slots' }
  | { kind: 'pactSlots' }
  | { kind: 'exhaustion'; from: number; to: number }
  | { kind: 'deathSaves' }
  | { kind: 'concentration' };

export interface RestPlan {
  patch: RestPatch;
  changes: RestChange[];
  healed: number;
}

export interface SpentDie {
  classIndex: string;
  /** The die result (what was rolled, or the average). */
  roll: number;
}

/** Average of a die as used when the player takes the fixed value: half the die, plus one. */
export const averageRoll = (die: number): number => Math.floor(die / 2) + 1;

export const hitDiceLeft = (p: HitDicePool): number => Math.max(0, p.total - p.used);

function baseResourcePatch(
  resources: ResourceState[],
  rest: 'short' | 'long',
): { patch: Record<string, number>; changes: RestChange[] } {
  const patch: Record<string, number> = {};
  const changes: RestChange[] = [];
  for (const r of resources) {
    if (resetsOn(r, rest) && r.current < r.max) {
      patch[r.key] = r.max;
      changes.push({ kind: 'resource', name: r.name, from: r.current, to: r.max });
    }
  }
  return { patch, changes };
}

/**
 * Short rest: spend hit dice to heal (the die result plus the Constitution modifier, at least 0
 * per die), restore short-rest resources and Pact Magic slots. Dice beyond what a class has left
 * are ignored.
 */
export function planShortRest(state: RestState, spent: SpentDie[], conMod: number): RestPlan {
  const used: Record<string, number> = {};
  for (const p of state.hitDice) used[p.classIndex] = p.used;
  let healedRaw = 0;
  let spentCount = 0;
  for (const s of spent) {
    const pool = state.hitDice.find((p) => p.classIndex === s.classIndex);
    if (!pool || pool.total - (used[s.classIndex] ?? 0) <= 0) continue;
    used[s.classIndex] = (used[s.classIndex] ?? 0) + 1;
    healedRaw += Math.max(0, s.roll + conMod);
    spentCount++;
  }
  const to = Math.min(state.hp.max, state.hp.current + healedRaw);
  const { patch: resources, changes: resourceChanges } = baseResourcePatch(
    state.resources,
    'short',
  );
  const changes: RestChange[] = [];
  if (spentCount > 0) changes.push({ kind: 'hitDice', spent: spentCount });
  if (to !== state.hp.current) changes.push({ kind: 'hp', from: state.hp.current, to });
  changes.push(...resourceChanges);
  if (state.slotsUsed.pact > 0) changes.push({ kind: 'pactSlots' });
  if (to > 0 && (state.deathSuccess > 0 || state.deathFail > 0))
    changes.push({ kind: 'deathSaves' });

  return {
    healed: to - state.hp.current,
    changes,
    patch: {
      hpCurrent: to,
      hpTemp: state.hp.temp,
      exhaustion: state.exhaustion,
      deathSuccess: to > 0 ? 0 : state.deathSuccess,
      deathFail: to > 0 ? 0 : state.deathFail,
      hitDiceUsed: used,
      resources,
      resetStandardSlots: false,
      resetPactSlots: true,
      concentration: state.concentration,
    },
  };
}

/**
 * Long rest: full hit points (temporary hit points end), half of the total hit dice back (at
 * least 1, largest dice first), all resources and spell slots, one level of exhaustion less,
 * death saves cleared, concentration ended.
 */
export function planLongRest(state: RestState): RestPlan {
  const total = state.hitDice.reduce((sum, p) => sum + p.total, 0);
  let regain = Math.max(1, Math.floor(total / 2));
  const used: Record<string, number> = {};
  let restored = 0;
  for (const p of [...state.hitDice].sort((a, b) => b.die - a.die)) {
    const back = Math.min(regain, p.used);
    used[p.classIndex] = p.used - back;
    regain -= back;
    restored += back;
  }
  for (const p of state.hitDice) used[p.classIndex] ??= p.used;

  const { patch: resources, changes: resourceChanges } = baseResourcePatch(state.resources, 'long');
  const exhaustion = Math.max(0, state.exhaustion - 1);
  const changes: RestChange[] = [];
  if (state.hp.current !== state.hp.max)
    changes.push({ kind: 'hp', from: state.hp.current, to: state.hp.max });
  if (state.hp.temp > 0) changes.push({ kind: 'tempHp', from: state.hp.temp });
  if (restored > 0) changes.push({ kind: 'hitDiceRestored', count: restored });
  changes.push(...resourceChanges);
  if (state.slotsUsed.standard > 0) changes.push({ kind: 'slots' });
  if (state.slotsUsed.pact > 0) changes.push({ kind: 'pactSlots' });
  if (exhaustion !== state.exhaustion)
    changes.push({ kind: 'exhaustion', from: state.exhaustion, to: exhaustion });
  if (state.deathSuccess > 0 || state.deathFail > 0) changes.push({ kind: 'deathSaves' });
  if (state.concentration) changes.push({ kind: 'concentration' });

  return {
    healed: state.hp.max - state.hp.current,
    changes,
    patch: {
      hpCurrent: state.hp.max,
      hpTemp: 0,
      exhaustion,
      deathSuccess: 0,
      deathFail: 0,
      hitDiceUsed: used,
      resources,
      resetStandardSlots: true,
      resetPactSlots: true,
      concentration: null,
    },
  };
}
