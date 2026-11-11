/** Casting rules: which slot a spell uses, upcasting, rituals and concentration. */
import type { PactSlots } from './slots';

export interface SlotState {
  /** Total and used slots per spell level (index 0 = level 1), nine entries each. */
  total: readonly number[];
  used: readonly number[];
  pact: (PactSlots & { used: number }) | null;
}

export interface SlotChoice {
  kind: 'standard' | 'pact';
  level: number;
}

export function remainingSlots(state: SlotState, level: number): number {
  return Math.max(0, (state.total[level - 1] ?? 0) - (state.used[level - 1] ?? 0));
}

export function pactRemaining(state: SlotState): number {
  return state.pact ? Math.max(0, state.pact.count - state.pact.used) : 0;
}

/** Every slot that could cast a spell of `spellLevel` (the spell's level or higher), lowest first. */
export function validSlots(state: SlotState, spellLevel: number): SlotChoice[] {
  const out: SlotChoice[] = [];
  for (let l = Math.max(1, spellLevel); l <= 9; l++) {
    // On a tie the Pact slot comes first: it comes back on a short rest.
    if (state.pact && state.pact.level === l && pactRemaining(state) > 0)
      out.push({ kind: 'pact', level: l });
    if (remainingSlots(state, l) > 0) out.push({ kind: 'standard', level: l });
  }
  return out;
}

export interface CastCheck {
  ok: boolean;
  reason?: 'no-slot' | 'invalid-slot';
  /** The slot that will be used (null for cantrips and rituals cast without a slot). */
  slot: SlotChoice | null;
}

/**
 * Can this spell be cast? Cantrips are free. A ritual spell can be cast as a ritual without a slot
 * (when the class allows it). Otherwise the lowest valid slot is used unless one is chosen.
 */
export function canCast(
  state: SlotState,
  spell: { level: number; ritual?: boolean },
  opts: { asRitual?: boolean; slot?: SlotChoice } = {},
): CastCheck {
  if (spell.level === 0) return { ok: true, slot: null };
  if (opts.asRitual && spell.ritual) return { ok: true, slot: null };
  const valid = validSlots(state, spell.level);
  if (opts.slot) {
    const hit = valid.find((s) => s.kind === opts.slot!.kind && s.level === opts.slot!.level);
    return hit ? { ok: true, slot: hit } : { ok: false, reason: 'invalid-slot', slot: null };
  }
  return valid[0] ? { ok: true, slot: valid[0] } : { ok: false, reason: 'no-slot', slot: null };
}

/** The state after spending one slot. Throws if there is none. */
export function consumeSlot(state: SlotState, slot: SlotChoice): SlotState {
  if (slot.kind === 'pact') {
    if (!state.pact || state.pact.level !== slot.level || pactRemaining(state) < 1)
      throw new Error('No Pact Magic slot available.');
    return { ...state, pact: { ...state.pact, used: state.pact.used + 1 } };
  }
  if (remainingSlots(state, slot.level) < 1) throw new Error(`No level ${slot.level} slot left.`);
  const used = [...state.used];
  used[slot.level - 1] = (used[slot.level - 1] ?? 0) + 1;
  return { ...state, used };
}

/** Give one slot back (undo, or a feature such as Arcane Recovery). Never goes below zero. */
export function restoreSlot(state: SlotState, slot: SlotChoice): SlotState {
  if (slot.kind === 'pact') {
    return state.pact
      ? { ...state, pact: { ...state.pact, used: Math.max(0, state.pact.used - 1) } }
      : state;
  }
  const used = [...state.used];
  used[slot.level - 1] = Math.max(0, (used[slot.level - 1] ?? 0) - 1);
  return { ...state, used };
}

/** The slot levels a spell of `spellLevel` can be cast at that still have a slot, without duplicates. */
export function upcastLevels(state: SlotState, spellLevel: number): number[] {
  return [...new Set(validSlots(state, spellLevel).map((s) => s.level))];
}

/** Constitution save DC to keep concentrating after taking damage: 10 or half the damage. */
export function concentrationDC(damage: number): number {
  return Math.max(10, Math.floor(Math.max(0, damage) / 2));
}

/** Casting a concentration spell ends the current one. */
export function needsConcentrationReplace(
  current: string | null,
  next: { concentration: boolean; ref: string },
): boolean {
  return next.concentration && current !== null && current !== next.ref;
}
