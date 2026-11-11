import { desc, eq, inArray } from 'drizzle-orm';

import { newId } from '@/domain/ids';
import {
  damage as damageHp,
  grantTemp,
  heal as healHp,
  indexOfCombatant,
  nextTurn,
  orderCombatants,
  previousTurn,
  turnAfterRemoval,
} from '@/rules/combat';
import { applyDamage, applyHealing, setTempHp, type HpState } from '@/rules/death-saves';

import { activityLog, characters, combatants, encounters } from '../schema';
import { stamp, touch, type UserDb } from './common';

export type Encounter = typeof encounters.$inferSelect;
export type Combatant = typeof combatants.$inferSelect;

export class EncounterError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EncounterError';
  }
}

export interface NewCombatant {
  kind: Combatant['kind'];
  /** The character id for party members, the monster index for monsters. */
  ref?: string | null;
  name: string;
  initiative?: number | null;
  initBonus?: number;
  hpCurrent?: number;
  hpMax: number;
  hpTemp?: number;
  ac: number;
  hidden?: boolean;
}

export interface EncounterView {
  encounter: Encounter;
  /** In turn order. Party members show their live hit points from the character sheet. */
  combatants: Combatant[];
}

export function createEncounter(db: UserDb, input: { name: string; campaignId?: string | null }) {
  const name = input.name.trim();
  if (!name) throw new EncounterError('An encounter needs a name.');
  const id = newId();
  db.insert(encounters)
    .values({ id, name, campaignId: input.campaignId ?? null, round: 1, turnIndex: 0, ...stamp() })
    .run();
  return id;
}

export const listEncounters = (db: UserDb): Encounter[] =>
  db.select().from(encounters).orderBy(desc(encounters.updatedAt)).all();

export function deleteEncounter(db: UserDb, id: string): void {
  db.delete(encounters).where(eq(encounters.id, id)).run();
}

/** Combatants in turn order, with party members' hit points taken from their character. */
function loadOrdered(db: UserDb, encounterId: string): Combatant[] {
  const rows = db.select().from(combatants).where(eq(combatants.encounterId, encounterId)).all();
  const ids = rows.flatMap((r) => (r.kind === 'character' && r.ref ? [r.ref] : []));
  const live = new Map(
    (ids.length > 0
      ? db.select().from(characters).where(inArray(characters.id, ids)).all()
      : []
    ).map((c) => [c.id, c]),
  );
  return orderCombatants(
    rows.map((r) => {
      const c = r.kind === 'character' && r.ref ? live.get(r.ref) : undefined;
      return c ? { ...r, hpCurrent: c.hpCurrent, hpTemp: c.hpTemp } : r;
    }),
  );
}

export function getEncounter(db: UserDb, id: string): EncounterView | undefined {
  const encounter = db.select().from(encounters).where(eq(encounters.id, id)).get();
  if (!encounter) return undefined;
  return { encounter, combatants: loadOrdered(db, id) };
}

const requireEncounter = (db: UserDb, id: string): Encounter => {
  const e = db.select().from(encounters).where(eq(encounters.id, id)).get();
  if (!e) throw new EncounterError('That encounter no longer exists.');
  return e;
};

const touchEncounter = (db: UserDb, id: string, extra: Partial<Encounter> = {}) =>
  db.update(encounters).set(touch(extra)).where(eq(encounters.id, id)).run();

/** Keep the same combatant on turn after the order changed (an addition or a new initiative). */
function keepCurrent(db: UserDb, e: Encounter, before: Combatant[]): void {
  if (e.status !== 'active') return;
  const currentId = before[e.turnIndex]?.id;
  const after = loadOrdered(db, e.id);
  const turnIndex = indexOfCombatant(after, currentId);
  if (turnIndex !== e.turnIndex) touchEncounter(db, e.id, { turnIndex });
}

export function addCombatants(
  db: UserDb,
  encounterId: string,
  inputs: readonly NewCombatant[],
): string[] {
  return db.transaction((tx) => {
    const e = requireEncounter(tx, encounterId);
    if (e.status === 'ended') throw new EncounterError('This encounter has ended.');
    const before = loadOrdered(tx, encounterId);
    let sort = before.reduce((m, c) => Math.max(m, c.sort), -1) + 1;
    const ids = inputs.map((input) => {
      const id = newId();
      tx.insert(combatants)
        .values({
          id,
          encounterId,
          kind: input.kind,
          ref: input.ref ?? null,
          name: input.name.trim() || 'Combatant',
          initiative: input.initiative ?? null,
          initBonus: input.initBonus ?? 0,
          hpCurrent: input.hpCurrent ?? input.hpMax,
          hpMax: input.hpMax,
          hpTemp: input.hpTemp ?? 0,
          ac: input.ac,
          conditions: [],
          hidden: input.hidden ? 1 : 0,
          sort: sort++,
          ...stamp(),
        })
        .run();
      return id;
    });
    touchEncounter(tx, encounterId);
    keepCurrent(tx, e, before);
    return ids;
  });
}

export interface CombatantPatch {
  name?: string;
  initiative?: number | null;
  initBonus?: number;
  ac?: number;
  hpMax?: number;
  conditions?: string[];
  hidden?: boolean;
}

export function updateCombatant(db: UserDb, id: string, patch: CombatantPatch): void {
  db.transaction((tx) => {
    const row = tx.select().from(combatants).where(eq(combatants.id, id)).get();
    if (!row) throw new EncounterError('That combatant no longer exists.');
    const e = requireEncounter(tx, row.encounterId);
    const before = loadOrdered(tx, row.encounterId);
    const set: Partial<typeof combatants.$inferInsert> = {};
    if (patch.name !== undefined) set.name = patch.name.trim() || row.name;
    if (patch.initiative !== undefined) set.initiative = patch.initiative;
    if (patch.initBonus !== undefined) set.initBonus = patch.initBonus;
    if (patch.ac !== undefined) set.ac = Math.max(0, Math.floor(patch.ac));
    if (patch.hpMax !== undefined) {
      set.hpMax = Math.max(1, Math.floor(patch.hpMax));
      set.hpCurrent = Math.min(row.hpCurrent, set.hpMax);
    }
    if (patch.conditions !== undefined) set.conditions = patch.conditions;
    if (patch.hidden !== undefined) set.hidden = patch.hidden ? 1 : 0;
    tx.update(combatants).set(touch(set)).where(eq(combatants.id, id)).run();
    touchEncounter(tx, row.encounterId);
    keepCurrent(tx, e, before);
  });
}

export type HpChange =
  | { type: 'damage'; amount: number; critical?: boolean }
  | { type: 'heal'; amount: number }
  | { type: 'temp'; amount: number };

/**
 * Damage, heal or grant temporary hit points. A party member's change is also written to their
 * character sheet (with death saving throw rules); monsters and custom combatants use plain hit points.
 */
export function changeHp(db: UserDb, id: string, change: HpChange): void {
  db.transaction((tx) => {
    const row = tx.select().from(combatants).where(eq(combatants.id, id)).get();
    if (!row) throw new EncounterError('That combatant no longer exists.');
    const character =
      row.kind === 'character' && row.ref
        ? tx.select().from(characters).where(eq(characters.id, row.ref)).get()
        : undefined;

    if (character) {
      const s: HpState = {
        current: character.hpCurrent,
        temp: character.hpTemp,
        max: row.hpMax,
        deathSuccess: character.deathSuccess,
        deathFail: character.deathFail,
      };
      const next =
        change.type === 'damage'
          ? applyDamage(s, change.amount, { critical: change.critical })
          : change.type === 'heal'
            ? applyHealing(s, change.amount)
            : setTempHp(s, change.amount);
      tx.update(characters)
        .set(
          touch({
            hpCurrent: next.current,
            hpTemp: next.temp,
            deathSuccess: next.deathSuccess,
            deathFail: next.deathFail,
          }),
        )
        .where(eq(characters.id, character.id))
        .run();
      tx.update(combatants)
        .set(touch({ hpCurrent: next.current, hpTemp: next.temp }))
        .where(eq(combatants.id, id))
        .run();
    } else {
      const hp = { current: row.hpCurrent, max: row.hpMax, temp: row.hpTemp };
      const next =
        change.type === 'damage'
          ? damageHp(hp, change.amount)
          : change.type === 'heal'
            ? healHp(hp, change.amount)
            : grantTemp(hp, change.amount);
      tx.update(combatants)
        .set(touch({ hpCurrent: next.current, hpTemp: next.temp }))
        .where(eq(combatants.id, id))
        .run();
    }
    touchEncounter(tx, row.encounterId);
  });
}

export function removeCombatant(db: UserDb, id: string): void {
  db.transaction((tx) => {
    const row = tx.select().from(combatants).where(eq(combatants.id, id)).get();
    if (!row) return;
    const e = requireEncounter(tx, row.encounterId);
    const before = loadOrdered(tx, row.encounterId);
    tx.delete(combatants).where(eq(combatants.id, id)).run();
    if (e.status === 'active') {
      const next = turnAfterRemoval(
        { round: e.round, turnIndex: e.turnIndex },
        before.findIndex((c) => c.id === id),
        before.length,
      );
      touchEncounter(tx, e.id, next);
    } else {
      touchEncounter(tx, e.id);
    }
  });
}

export function startEncounter(db: UserDb, id: string): void {
  db.transaction((tx) => {
    const e = requireEncounter(tx, id);
    if (e.status !== 'setup') throw new EncounterError('This encounter has already started.');
    if (loadOrdered(tx, id).length === 0) throw new EncounterError('Add combatants first.');
    touchEncounter(tx, id, { status: 'active', round: 1, turnIndex: 0 });
  });
}

export function advanceTurn(db: UserDb, id: string, direction: 'next' | 'previous'): void {
  db.transaction((tx) => {
    const e = requireEncounter(tx, id);
    if (e.status !== 'active') throw new EncounterError('The encounter is not running.');
    const count = loadOrdered(tx, id).length;
    const state = { round: e.round, turnIndex: e.turnIndex };
    touchEncounter(
      tx,
      id,
      direction === 'next' ? nextTurn(state, count) : previousTurn(state, count),
    );
  });
}

/** End the encounter and log a summary of how it finished. */
export function endEncounter(db: UserDb, id: string): void {
  db.transaction((tx) => {
    const e = requireEncounter(tx, id);
    if (e.status === 'ended') return;
    const list = loadOrdered(tx, id);
    touchEncounter(tx, id, { status: 'ended' });
    tx.insert(activityLog)
      .values({
        id: newId(),
        characterId: null,
        encounterId: id,
        type: 'encounter_ended',
        payload: {
          name: e.name,
          rounds: e.round,
          combatants: list.map((c) => ({
            name: c.name,
            kind: c.kind,
            hpCurrent: c.hpCurrent,
            hpMax: c.hpMax,
          })),
        },
        ...stamp(),
      })
      .run();
  });
}
