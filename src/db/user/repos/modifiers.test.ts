/** @jest-environment node */
import { createTestUserDb } from '@/test/db';

import { createCharacter, getAggregate } from './characters';
import { setClock } from './common';
import { addModifier, deleteModifier, listModifiers, setModifierActive } from './modifiers';

afterEach(() => setClock());

function setup() {
  setClock(() => 1000);
  const t = createTestUserDb();
  const id = createCharacter(t.db, { name: 'X', classes: [{ classRef: 'srd:fighter', level: 1 }] });
  return { t, id };
}

describe('manual modifier repository', () => {
  it('adds, lists, toggles and deletes modifiers, touching the character', () => {
    const { t, id } = setup();
    setClock(() => 2000);
    const mid = addModifier(t.db, id, {
      target: 'ac',
      op: 'add',
      value: 1,
      label: ' Ring of Protection ',
    });
    const rows = listModifiers(t.db, id);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: mid,
      target: 'ac',
      op: 'add',
      value: 1,
      sourceLabel: 'Ring of Protection',
      active: 1,
    });
    expect(getAggregate(t.db, id)!.character.updatedAt).toBe(2000);

    setClock(() => 3000);
    setModifierActive(t.db, id, mid, false);
    expect(listModifiers(t.db, id)[0]!.active).toBe(0);
    expect(getAggregate(t.db, id)!.character.updatedAt).toBe(3000);

    deleteModifier(t.db, id, mid);
    expect(listModifiers(t.db, id)).toEqual([]);
  });

  it('rejects invalid input and saves nothing', () => {
    const { t, id } = setup();
    expect(() =>
      addModifier(t.db, id, { target: 'nonsense', op: 'add', value: 1, label: 'x' }),
    ).toThrow();
    expect(() =>
      addModifier(t.db, id, { target: 'ac', op: 'add', value: 1, label: '  ' }),
    ).toThrow();
    expect(() =>
      addModifier(t.db, id, { target: 'ac', op: 'add', value: 1.5, label: 'x' }),
    ).toThrow();
    expect(() =>
      addModifier(t.db, id, { target: 'ac', op: 'add', value: 500, label: 'x' }),
    ).toThrow();
    expect(listModifiers(t.db, id)).toEqual([]);
  });

  it('only changes modifiers that belong to the given character', () => {
    const { t, id } = setup();
    const other = createCharacter(t.db, {
      name: 'Y',
      classes: [{ classRef: 'srd:wizard', level: 1 }],
    });
    const mid = addModifier(t.db, id, { target: 'speed', op: 'add', value: 5, label: 'Boots' });
    setModifierActive(t.db, other, mid, false);
    deleteModifier(t.db, other, mid);
    expect(listModifiers(t.db, id)).toHaveLength(1);
    expect(listModifiers(t.db, id)[0]!.active).toBe(1);
  });
});

describe('dice modifiers', () => {
  it('stores bonus dice with a zero value', () => {
    const { t, id } = setup();
    addModifier(t.db, id, { target: 'damage', op: 'add', value: 5, label: 'Aura', dice: '1d4' });
    const [row] = listModifiers(t.db, id);
    expect(row).toMatchObject({ target: 'damage', value: 0, dice: '1d4' });
  });
});
