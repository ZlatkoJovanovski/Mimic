import { ALL_TARGETS, TARGET_GROUPS, groupOf, modifierFormSchema } from './modifier-form';

const ok = { target: 'ac', op: 'add' as const, value: 1, label: 'Ring' };

describe('modifier form validation', () => {
  it('accepts a valid modifier and trims the name', () => {
    expect(modifierFormSchema.parse({ ...ok, label: '  Ring  ' }).label).toBe('Ring');
  });

  it('rejects an unknown target, an empty name and bad numbers', () => {
    const msg = (v: unknown) => {
      const r = modifierFormSchema.safeParse(v);
      return r.success ? null : r.error.issues[0]!.message;
    };
    expect(msg({ ...ok, target: 'luck' })).toBe('Choose what this changes');
    expect(msg({ ...ok, label: '   ' })).toBe('Give it a name');
    expect(msg({ ...ok, label: 'x'.repeat(61) })).toBe('Name is too long');
    expect(msg({ ...ok, value: 100 })).toBe('Too large');
    expect(msg({ ...ok, value: -100 })).toBe('Too small');
    expect(modifierFormSchema.safeParse({ ...ok, value: 0.5 }).success).toBe(false);
    expect(modifierFormSchema.safeParse({ ...ok, op: 'multiply' }).success).toBe(false);
  });

  it('allows negative values for penalties', () => {
    expect(modifierFormSchema.safeParse({ ...ok, value: -2 }).success).toBe(true);
  });
});

describe('target groups', () => {
  it('lists every target the rules engine understands, without duplicates', () => {
    expect(new Set(ALL_TARGETS).size).toBe(ALL_TARGETS.length);
    for (const t of [
      'ac',
      'speed',
      'initiative',
      'hp_max',
      'attack',
      'damage',
      'spell_dc',
      'spell_attack',
      'save:all',
      'save:dex',
      'ability:str',
      'check:dex',
      'skill:stealth',
    ]) {
      expect(ALL_TARGETS).toContain(t);
    }
    expect(TARGET_GROUPS.find((g) => g.id === 'skill')!.targets).toHaveLength(18);
  });

  it('finds the group of a target', () => {
    expect(groupOf('save:wis')?.id).toBe('save');
    expect(groupOf('ac')?.id).toBe('ac');
    expect(groupOf('nope')).toBeUndefined();
  });
});

describe('bonus dice', () => {
  const base = { target: 'damage', op: 'add', value: 0, label: 'Aura' } as const;

  it('accepts dice on attack and damage only', () => {
    expect(modifierFormSchema.safeParse({ ...base, dice: '1d4' }).success).toBe(true);
    expect(modifierFormSchema.safeParse({ ...base, target: 'attack', dice: '2D6' }).success).toBe(
      true,
    );
    expect(modifierFormSchema.safeParse({ ...base, target: 'ac', dice: '1d4' }).success).toBe(
      false,
    );
    expect(modifierFormSchema.safeParse({ ...base, op: 'set', dice: '1d4' }).success).toBe(false);
  });

  it('rejects things that are not dice', () => {
    for (const d of ['d4', '1d7', '+1d4', 'abc', '0d6']) {
      expect(modifierFormSchema.safeParse({ ...base, dice: d }).success).toBe(false);
    }
  });
});
