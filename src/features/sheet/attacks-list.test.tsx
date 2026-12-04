import '@/i18n';

import { fireEvent, screen } from '@testing-library/react-native';

import type { DerivedAttack } from '@/rules/attacks';
import { renderWithTheme } from '@/test/render';

import { AttacksList, damageText } from './components/CombatParts';

const sword = {
  name: 'Longsword',
  itemIndex: 'longsword',
  ability: 'str',
  proficient: true,
  ranged: false,
  attackBonus: { value: 5, breakdown: [] },
  damageDice: '1d8',
  damageType: 'slashing',
  damageBonus: { value: 5, breakdown: [] },
  attackBonusDice: [],
  damageBonusDice: [],
  versatileDice: '1d10',
  twoHanded: { damageBonus: { value: 3, breakdown: [] }, damageBonusDice: [] },
  properties: ['versatile'],
  range: '5 ft.',
} as unknown as DerivedAttack;

const dagger = {
  ...sword,
  name: 'Dagger',
  itemIndex: 'dagger',
  versatileDice: null,
  twoHanded: null,
};

describe('versatile weapons on the combat tab', () => {
  it('shows the one-handed and two-handed damage', () => {
    expect(damageText(sword)).toBe('1d8 + 5 slashing');
    expect(damageText(sword, true)).toBe('1d10 + 3 slashing');
  });

  it('offers a two-handed switch and rolls the damage that way', async () => {
    const onDamage = jest.fn();
    await renderWithTheme(
      <AttacksList attacks={[sword]} onAttack={jest.fn()} onDamage={onDamage} />,
    );
    await fireEvent.press(screen.getByLabelText('Roll damage for Longsword'));
    expect(onDamage).toHaveBeenLastCalledWith(sword, false, false);

    await fireEvent.press(screen.getByLabelText('Hold Longsword in two hands'));
    expect(screen.getByText('1d10 + 3 slashing')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Roll critical hit damage for Longsword'));
    expect(onDamage).toHaveBeenLastCalledWith(sword, true, true);
  });

  it('has no switch for a weapon that cannot be held two ways', async () => {
    await renderWithTheme(
      <AttacksList attacks={[dagger as DerivedAttack]} onAttack={jest.fn()} onDamage={jest.fn()} />,
    );
    expect(screen.queryByLabelText('Hold Dagger in two hands')).toBeNull();
  });
});
