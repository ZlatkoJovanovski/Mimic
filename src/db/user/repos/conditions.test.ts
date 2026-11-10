/** @jest-environment node */
import { createTestUserDb } from '@/test/db';

import { createCharacter, getAggregate, setCondition } from './characters';
import { setClock } from './common';

afterEach(() => setClock());

describe('setCondition', () => {
  it('turns a condition on, updates it, and turns it off', () => {
    setClock(() => 1000);
    const t = createTestUserDb();
    const id = createCharacter(t.db, {
      name: 'X',
      classes: [{ classRef: 'srd:fighter', level: 1 }],
    });

    setClock(() => 2000);
    setCondition(t.db, id, 'srd:poisoned', true);
    setCondition(t.db, id, 'srd:poisoned', true, 'from a trap'); // already on: updates the note, no duplicate
    setCondition(t.db, id, 'srd:prone', true);
    let agg = getAggregate(t.db, id)!;
    expect(agg.conditions.map((c) => c.conditionRef).sort()).toEqual(['srd:poisoned', 'srd:prone']);
    expect(agg.conditions.find((c) => c.conditionRef === 'srd:poisoned')?.note).toBe('from a trap');
    expect(agg.character.updatedAt).toBe(2000);

    setCondition(t.db, id, 'srd:poisoned', false);
    agg = getAggregate(t.db, id)!;
    expect(agg.conditions.map((c) => c.conditionRef)).toEqual(['srd:prone']);
    setCondition(t.db, id, 'srd:not-set', false); // removing something that is not set is harmless
    expect(getAggregate(t.db, id)!.conditions).toHaveLength(1);
  });
});
