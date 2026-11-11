/** Combat tracker rules: initiative order, turns, removal, and simple hit point changes. */

export interface OrderedCombatant {
  id: string;
  initiative: number | null;
  /** Used to break ties: the higher bonus (Dexterity modifier) goes first. */
  initBonus: number;
  /** Insertion order: the final tiebreak, so the sort is stable. */
  sort: number;
}

/**
 * Turn order: highest initiative first. Ties go to the higher initiative bonus, then to whoever was
 * added first. Combatants without an initiative yet go last, in the order they were added.
 */
export function orderCombatants<T extends OrderedCombatant>(list: readonly T[]): T[] {
  return [...list].sort((a, b) => {
    const ai = a.initiative;
    const bi = b.initiative;
    if (ai === null && bi !== null) return 1;
    if (ai !== null && bi === null) return -1;
    if (ai !== null && bi !== null && ai !== bi) return bi - ai;
    return b.initBonus - a.initBonus || a.sort - b.sort;
  });
}

export interface TurnState {
  round: number;
  turnIndex: number;
}

/** Move to the next combatant; after the last one a new round starts. */
export function nextTurn(state: TurnState, count: number): TurnState {
  if (count <= 0) return state;
  if (state.turnIndex + 1 >= count) return { round: state.round + 1, turnIndex: 0 };
  return { round: state.round, turnIndex: state.turnIndex + 1 };
}

/** Go back one turn. At the very start of round 1 there is nowhere to go. */
export function previousTurn(state: TurnState, count: number): TurnState {
  if (count <= 0) return state;
  if (state.turnIndex > 0) return { round: state.round, turnIndex: state.turnIndex - 1 };
  if (state.round > 1) return { round: state.round - 1, turnIndex: count - 1 };
  return state;
}

/**
 * The turn state after removing the combatant at `removedIndex` from an order of `count` combatants.
 * Removing someone earlier in the order keeps the same combatant active; removing the active one
 * passes the turn to whoever is next (a new round if they were last).
 */
export function turnAfterRemoval(state: TurnState, removedIndex: number, count: number): TurnState {
  const left = count - 1;
  if (left <= 0) return { round: state.round, turnIndex: 0 };
  if (removedIndex < state.turnIndex) return { ...state, turnIndex: state.turnIndex - 1 };
  if (removedIndex === state.turnIndex && state.turnIndex >= left) {
    return { round: state.round + 1, turnIndex: 0 };
  }
  return state;
}

/** Index of a combatant in an order, for keeping the same one active after the order changes. */
export function indexOfCombatant(order: readonly { id: string }[], id: string | undefined): number {
  const i = id === undefined ? -1 : order.findIndex((c) => c.id === id);
  return i === -1 ? 0 : i;
}

export interface HpValues {
  current: number;
  max: number;
  temp: number;
}

/** Damage takes temporary hit points first, then hit points (never below 0). */
export function damage(hp: HpValues, amount: number): HpValues {
  if (amount <= 0) return hp;
  const absorbed = Math.min(hp.temp, amount);
  return {
    ...hp,
    temp: hp.temp - absorbed,
    current: Math.max(0, hp.current - (amount - absorbed)),
  };
}

/** Healing raises hit points up to the maximum. */
export function heal(hp: HpValues, amount: number): HpValues {
  if (amount <= 0) return hp;
  return { ...hp, current: Math.min(hp.max, hp.current + amount) };
}

/** Temporary hit points do not stack: keep the larger value. */
export function grantTemp(hp: HpValues, amount: number): HpValues {
  return { ...hp, temp: Math.max(hp.temp, Math.max(0, amount)) };
}

/**
 * Names for added monsters. A single new monster with no namesake keeps its plain name; otherwise
 * each gets the next free number ("Goblin 1", "Goblin 2", ...), continuing after existing ones.
 * An existing plain "Goblin" counts as number 1.
 */
export function numberedNames(base: string, count: number, existing: readonly string[]): string[] {
  const escaped = base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`^${escaped}(?: (\\d+))?$`);
  let highest = 0;
  let any = false;
  for (const name of existing) {
    const m = pattern.exec(name);
    if (!m) continue;
    any = true;
    highest = Math.max(highest, m[1] ? Number(m[1]) : 1);
  }
  if (!any && count === 1) return [base];
  return Array.from({ length: count }, (_, i) => `${base} ${highest + i + 1}`);
}
