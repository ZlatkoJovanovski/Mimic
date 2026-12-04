import { derived } from './types';
import { applyModifiers, bonusDiceFor, fromRow, type Modifier } from './modifiers';

const aura: Modifier = { target: 'damage', op: 'add', value: 0, label: 'Aura', dice: '1d4' };

describe('modifier rows', () => {
  it('keeps the dice of a stored modifier, and nothing extra for a flat one', () => {
    const row = { target: 'damage', op: 'add' as const, value: 0, sourceLabel: 'Aura', active: 1 };
    expect(fromRow({ ...row, dice: '1d4' })).toMatchObject({ dice: '1d4', active: true });
    expect(fromRow({ ...row, dice: null })).not.toHaveProperty('dice');
    expect(fromRow(row)).not.toHaveProperty('dice');
    expect(fromRow({ ...row, sourceLabel: '', active: 0 })).toMatchObject({
      label: 'Modifier',
      active: false,
    });
  });
});

describe('bonus dice', () => {
  it('lists active dice bonuses for the target', () => {
    expect(bonusDiceFor([aura], 'damage')).toEqual([{ label: 'Aura', dice: '1d4' }]);
    expect(bonusDiceFor([aura], 'attack')).toEqual([]);
  });

  it('skips switched-off, flat and non-additive modifiers', () => {
    const mods: Modifier[] = [
      { ...aura, active: false },
      { target: 'damage', op: 'add', value: 2, label: 'Flat' },
      { ...aura, op: 'set' },
    ];
    expect(bonusDiceFor(mods, 'damage')).toEqual([]);
  });

  it('honours which attacks a bonus applies to', () => {
    const ranged: Modifier = { ...aura, label: 'Ranged only', appliesTo: 'ranged' };
    expect(bonusDiceFor([ranged], 'damage', (m) => m.appliesTo !== 'ranged')).toEqual([]);
    expect(bonusDiceFor([ranged], 'damage', () => true)).toHaveLength(1);
  });

  it('never adds dice into a flat number', () => {
    const base = derived([{ label: 'Strength modifier', value: 3 }]);
    expect(applyModifiers(base, [aura]).value).toBe(3);
  });
});

describe('minimum floors', () => {
  it('raises a value that is below the floor and leaves one above it', () => {
    const base = derived([{ label: 'Base', value: 8 }]);
    const low = applyModifiers(base, [{ target: 'ac', op: 'min', value: 13, label: 'Floor' }]);
    expect(low.value).toBe(13);
    expect(low.breakdown.at(-1)?.label).toContain('minimum 13');
    expect(
      applyModifiers(base, [{ target: 'ac', op: 'min', value: 5, label: 'Floor' }]).value,
    ).toBe(8);
  });
});
