import { derived, type BreakdownEntry, type Derived } from './types';

export type ModifierOp = 'add' | 'set' | 'min';

/**
 * A numeric effect on a derived value.
 * Targets: ac | save:<ability> | save:all | skill:<index> | check:<ability> | speed | hp_max |
 * initiative | attack | damage | spell_dc | spell_attack | ability:<ability> | passive:<skill>
 */
export interface Modifier {
  target: string;
  op: ModifierOp;
  value: number;
  label: string;
  /** Free text shown next to the value when the bonus only applies sometimes. */
  note?: string;
  /** Bonus dice such as "1d4" (an aura or a spell). Rolled with the attack or damage, never summed. */
  dice?: string;
  /** Only applies to some attacks: "ranged", "melee" or "dueling" (one-handed melee, no other weapon). */
  appliesTo?: 'ranged' | 'melee' | 'dueling';
  active?: boolean;
}

/** Shape of a stored modifiers row (src/db/user/schema.ts) as the rules layer sees it. */
export interface ModifierRow {
  target: string;
  op: ModifierOp;
  value: number;
  sourceLabel: string;
  active: number;
  dice?: string | null;
}

export const fromRow = (r: ModifierRow): Modifier => ({
  target: r.target,
  op: r.op,
  value: r.value,
  label: r.sourceLabel || 'Modifier',
  active: r.active === 1,
  ...(r.dice ? { dice: r.dice } : {}),
});

/** A dice bonus to roll along with an attack or damage roll. */
export interface BonusDice {
  label: string;
  dice: string;
}

/** Active dice bonuses for a target ("attack" or "damage"), honouring `appliesTo`. */
export const bonusDiceFor = (
  mods: Modifier[],
  target: string,
  applies: (m: Modifier) => boolean = () => true,
): BonusDice[] =>
  mods
    .filter(
      (m) => m.active !== false && m.target === target && m.op === 'add' && m.dice && applies(m),
    )
    .map((m) => ({ label: m.label, dice: m.dice! }));

/** Active modifiers that apply to any of the given targets. */
export const modifiersFor = (mods: Modifier[], ...targets: string[]): Modifier[] =>
  mods.filter((m) => m.active !== false && targets.includes(m.target));

/**
 * Apply modifiers to a base value in a fixed order:
 *   base -> set (the highest set value replaces the base) -> add (all summed) -> min (floor).
 */
export function applyModifiers(base: Derived, mods: Modifier[]): Derived {
  const active = mods.filter((m) => m.active !== false && !m.dice);
  let entries: BreakdownEntry[] = [...base.breakdown];
  let value = base.value;

  const sets = active.filter((m) => m.op === 'set');
  if (sets.length > 0) {
    const best = sets.reduce((a, b) => (b.value > a.value ? b : a));
    entries = [{ label: best.label, value: best.value }];
    value = best.value;
  }

  for (const m of active.filter((x) => x.op === 'add')) {
    entries.push({ label: m.note ? `${m.label} (${m.note})` : m.label, value: m.value });
    value += m.value;
  }

  const floors = active.filter((m) => m.op === 'min');
  if (floors.length > 0) {
    const floor = floors.reduce((a, b) => (b.value > a.value ? b : a));
    if (value < floor.value) {
      entries.push({
        label: `${floor.label} (minimum ${floor.value})`,
        value: floor.value - value,
      });
      value = floor.value;
    }
  }

  const result = derived(entries);
  return { value, breakdown: result.breakdown };
}
