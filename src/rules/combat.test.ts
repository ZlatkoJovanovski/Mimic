import {
  damage,
  grantTemp,
  heal,
  indexOfCombatant,
  nextTurn,
  numberedNames,
  orderCombatants,
  previousTurn,
  turnAfterRemoval,
} from './combat';

const c = (id: string, initiative: number | null, initBonus = 0, sort = 0) => ({
  id,
  initiative,
  initBonus,
  sort,
});

describe('orderCombatants', () => {
  it('sorts by initiative, highest first', () => {
    expect(orderCombatants([c('a', 10), c('b', 18), c('c', 14)]).map((x) => x.id)).toEqual([
      'b',
      'c',
      'a',
    ]);
  });

  it('breaks ties by initiative bonus, then by who was added first', () => {
    const order = orderCombatants([
      c('slow', 12, 0, 0),
      c('quick', 12, 3, 1),
      c('same-a', 12, 0, 2),
      c('same-b', 12, 0, 3),
    ]);
    expect(order.map((x) => x.id)).toEqual(['quick', 'slow', 'same-a', 'same-b']);
  });

  it('puts combatants without an initiative last, in the order they were added', () => {
    const order = orderCombatants([c('x', null, 0, 5), c('a', 3, 0, 1), c('y', null, 0, 2)]);
    expect(order.map((o) => o.id)).toEqual(['a', 'y', 'x']);
  });

  it('is stable and does not change the input', () => {
    const input = [c('a', 5, 0, 0), c('b', 5, 0, 1)];
    const copy = [...input];
    expect(orderCombatants(input).map((x) => x.id)).toEqual(['a', 'b']);
    expect(input).toEqual(copy);
  });

  it('handles negative and decimal initiative', () => {
    expect(orderCombatants([c('a', -1), c('b', 0.5), c('c', 0)]).map((x) => x.id)).toEqual([
      'b',
      'c',
      'a',
    ]);
  });
});

describe('turns', () => {
  it('advances and starts a new round after the last combatant', () => {
    expect(nextTurn({ round: 1, turnIndex: 0 }, 3)).toEqual({ round: 1, turnIndex: 1 });
    expect(nextTurn({ round: 1, turnIndex: 2 }, 3)).toEqual({ round: 2, turnIndex: 0 });
    expect(nextTurn({ round: 4, turnIndex: 0 }, 0)).toEqual({ round: 4, turnIndex: 0 });
  });

  it('goes back, including to the previous round, but not before round 1', () => {
    expect(previousTurn({ round: 2, turnIndex: 2 }, 3)).toEqual({ round: 2, turnIndex: 1 });
    expect(previousTurn({ round: 2, turnIndex: 0 }, 3)).toEqual({ round: 1, turnIndex: 2 });
    expect(previousTurn({ round: 1, turnIndex: 0 }, 3)).toEqual({ round: 1, turnIndex: 0 });
    expect(previousTurn({ round: 3, turnIndex: 0 }, 0)).toEqual({ round: 3, turnIndex: 0 });
  });
});

describe('turnAfterRemoval', () => {
  it('keeps the same combatant active when someone earlier leaves', () => {
    expect(turnAfterRemoval({ round: 2, turnIndex: 2 }, 0, 4)).toEqual({ round: 2, turnIndex: 1 });
  });

  it('keeps the index when someone later leaves', () => {
    expect(turnAfterRemoval({ round: 2, turnIndex: 1 }, 3, 4)).toEqual({ round: 2, turnIndex: 1 });
  });

  it('passes the turn to the next one when the active combatant leaves', () => {
    expect(turnAfterRemoval({ round: 2, turnIndex: 1 }, 1, 4)).toEqual({ round: 2, turnIndex: 1 });
  });

  it('starts a new round when the active, last combatant leaves', () => {
    expect(turnAfterRemoval({ round: 2, turnIndex: 3 }, 3, 4)).toEqual({ round: 3, turnIndex: 0 });
  });

  it('resets the index when nobody is left', () => {
    expect(turnAfterRemoval({ round: 5, turnIndex: 0 }, 0, 1)).toEqual({ round: 5, turnIndex: 0 });
  });
});

describe('indexOfCombatant', () => {
  it('finds the combatant, falling back to the start', () => {
    const order = [{ id: 'a' }, { id: 'b' }];
    expect(indexOfCombatant(order, 'b')).toBe(1);
    expect(indexOfCombatant(order, 'zzz')).toBe(0);
    expect(indexOfCombatant(order, undefined)).toBe(0);
  });
});

describe('hit points', () => {
  const hp = { current: 10, max: 20, temp: 3 };

  it('damage takes temporary hit points first and never goes below 0', () => {
    expect(damage(hp, 2)).toEqual({ current: 10, max: 20, temp: 1 });
    expect(damage(hp, 8)).toEqual({ current: 5, max: 20, temp: 0 });
    expect(damage(hp, 99)).toEqual({ current: 0, max: 20, temp: 0 });
    expect(damage(hp, 0)).toBe(hp);
    expect(damage(hp, -5)).toBe(hp);
  });

  it('healing stops at the maximum', () => {
    expect(heal(hp, 4).current).toBe(14);
    expect(heal(hp, 50).current).toBe(20);
    expect(heal(hp, 0)).toBe(hp);
  });

  it('temporary hit points keep the larger value', () => {
    expect(grantTemp(hp, 2).temp).toBe(3);
    expect(grantTemp(hp, 7).temp).toBe(7);
    expect(grantTemp(hp, -4).temp).toBe(3);
  });
});

describe('numberedNames', () => {
  it('keeps a plain name for a single new monster', () => {
    expect(numberedNames('Goblin', 1, [])).toEqual(['Goblin']);
    expect(numberedNames('Goblin', 1, ['Orc'])).toEqual(['Goblin']);
  });

  it('numbers several monsters from 1', () => {
    expect(numberedNames('Goblin', 3, [])).toEqual(['Goblin 1', 'Goblin 2', 'Goblin 3']);
  });

  it('continues after existing numbers, and treats a plain name as number 1', () => {
    expect(numberedNames('Goblin', 2, ['Goblin 1', 'Goblin 2'])).toEqual(['Goblin 3', 'Goblin 4']);
    expect(numberedNames('Goblin', 1, ['Goblin'])).toEqual(['Goblin 2']);
    expect(numberedNames('Goblin', 2, ['Goblin 7', 'Orc 1'])).toEqual(['Goblin 8', 'Goblin 9']);
  });

  it('does not confuse similar names or special characters', () => {
    expect(numberedNames('Goblin', 1, ['Goblin Boss'])).toEqual(['Goblin']);
    expect(numberedNames('Ogre (zombie)', 2, [])).toEqual(['Ogre (zombie) 1', 'Ogre (zombie) 2']);
  });
});
