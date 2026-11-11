/** @jest-environment node */
import { getClassLevels } from '@/db/srd/repos/classes';
import { createTestSrdDb } from '@/test/srd-db';

import { computeSlots, type SlotClass } from './slots';

const { db, close } = createTestSrdDb();
afterAll(close);

/** The class's own slots at `level`, read from the real SRD data. */
function slotClass(classIndex: string, level: number): SlotClass {
  const row = getClassLevels(db, classIndex).find((r) => r.level === level && !r.subclassIndex);
  return { classIndex, subclassIndex: null, level, spellSlots: row?.spellSlots ?? null };
}

describe('slots from the real SRD class tables', () => {
  it('single casters read their own table', () => {
    expect(computeSlots([slotClass('wizard', 5)]).standard).toEqual([4, 3, 2, 0, 0, 0, 0, 0, 0]);
    expect(computeSlots([slotClass('cleric', 1)]).standard[0]).toBe(2);
    expect(computeSlots([slotClass('ranger', 5)]).standard).toEqual([4, 2, 0, 0, 0, 0, 0, 0, 0]);
    expect(computeSlots([slotClass('paladin', 2)]).standard[0]).toBe(2);
    expect(computeSlots([slotClass('fighter', 5)]).standard.every((n) => n === 0)).toBe(true);
  });

  it('Paladin 2 / Sorcerer 3 has caster level 4 and slots 4/3', () => {
    const r = computeSlots([slotClass('paladin', 2), slotClass('sorcerer', 3)]);
    expect(r.casterLevel).toBe(4);
    expect(r.standard).toEqual([4, 3, 0, 0, 0, 0, 0, 0, 0]);
  });

  it('Warlock pact slots come from the warlock table and stay separate', () => {
    expect(computeSlots([slotClass('warlock', 1)]).pact).toEqual({ level: 1, count: 1 });
    expect(computeSlots([slotClass('warlock', 3)]).pact).toEqual({ level: 2, count: 2 });
    expect(computeSlots([slotClass('warlock', 11)]).pact).toEqual({ level: 5, count: 3 });
    const mixed = computeSlots([slotClass('warlock', 3), slotClass('sorcerer', 2)]);
    expect(mixed.pact).toEqual({ level: 2, count: 2 });
    expect(mixed.standard).toEqual([3, 0, 0, 0, 0, 0, 0, 0, 0]);
  });
});
