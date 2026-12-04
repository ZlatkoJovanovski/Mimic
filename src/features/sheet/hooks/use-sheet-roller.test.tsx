import '@/i18n';

import { act, renderHook } from '@testing-library/react-native';

import { useSheetRoller } from './use-sheet-roller';

const mockPerform = jest.fn();
jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}));
jest.mock('@/features/dice/hooks/use-roll', () => ({
  performRoll: (...a: unknown[]) => mockPerform(...a),
  rollKeys: { all: ['rolls'] },
}));

const result = (total: number, natural: number | null) => ({ total, natural });

describe('useSheetRoller', () => {
  beforeEach(() => jest.clearAllMocks());

  it('rolls a d20 check with the bonus and reports the total', async () => {
    mockPerform.mockReturnValue(result(17, 12));
    const { result: hook } = await renderHook(() => useSheetRoller('c1'));
    await act(async () => hook.current.check('Stealth', 5));
    expect(mockPerform).toHaveBeenCalledWith({
      expression: '1d20+5',
      label: 'Stealth',
      characterId: 'c1',
      mode: 'normal',
    });
    expect(hook.current.message).toBe('Stealth: 17');
  });

  it('flags a natural 20', async () => {
    mockPerform.mockReturnValue(result(25, 20));
    const { result: hook } = await renderHook(() => useSheetRoller('c1'));
    await act(async () => hook.current.check('Athletics', 5));
    expect(hook.current.message).toBe('Athletics: 25 Natural 20!');
    await act(async () => hook.current.dismiss());
    expect(hook.current.message).toBeNull();
  });

  it('doubles the dice but not the bonus for critical damage, without advantage', async () => {
    mockPerform.mockReturnValue(result(14, null));
    const { result: hook } = await renderHook(() => useSheetRoller('c1'));
    const attack = {
      name: 'Longsword',
      damageDice: '1d8',
      damageBonus: { value: 3 },
      attackBonus: { value: 5 },
      attackBonusDice: [],
      damageBonusDice: [],
    } as never;
    await act(async () => hook.current.damage(attack, true));
    expect(mockPerform).toHaveBeenCalledWith(
      expect.objectContaining({ expression: '2d8+3', mode: 'normal' }),
    );
    await act(async () => hook.current.attack(attack));
    expect(mockPerform).toHaveBeenLastCalledWith(expect.objectContaining({ expression: '1d20+5' }));
  });
});

describe('useSheetRoller bonus dice', () => {
  beforeEach(() => jest.clearAllMocks());
  const weapon = {
    name: 'Longsword',
    damageDice: '1d8',
    damageBonus: { value: 3 },
    damageBonusDice: [{ label: 'Aura', dice: '1d4' }],
    attackBonus: { value: 5 },
    attackBonusDice: [{ label: 'Bless', dice: '1d4' }],
  };
  const a = weapon as any;

  it('rolls the weapon dice together with the bonus dice', async () => {
    mockPerform.mockReturnValue(result(9, null));
    const { result: hook } = await renderHook(() => useSheetRoller('c1'));
    await act(async () => hook.current.damage(a, false));
    expect(mockPerform.mock.calls.at(-1)[0].expression).toBe('1d8+1d4+3');
  });

  it('doubles every die on a critical hit but not the flat bonus', async () => {
    mockPerform.mockReturnValue(result(9, null));
    const { result: hook } = await renderHook(() => useSheetRoller('c1'));
    await act(async () => hook.current.damage(a, true));
    expect(mockPerform.mock.calls.at(-1)[0].expression).toBe('2d8+2d4+3');
  });

  it('adds attack bonus dice to the d20', async () => {
    mockPerform.mockReturnValue(result(9, 5));
    const { result: hook } = await renderHook(() => useSheetRoller('c1'));
    await act(async () => hook.current.attack(a));
    expect(mockPerform.mock.calls.at(-1)[0].expression).toBe('1d20+5+1d4');
  });
});

describe('useSheetRoller two-handed damage', () => {
  beforeEach(() => jest.clearAllMocks());
  const sword = {
    name: 'Longsword',
    damageDice: '1d8',
    damageBonus: { value: 5 },
    damageBonusDice: [],
    attackBonus: { value: 5 },
    attackBonusDice: [],
    versatileDice: '1d10',
    twoHanded: { damageBonus: { value: 3 }, damageBonusDice: [] },
  } as never;

  it('rolls the two-handed die with the two-handed bonus', async () => {
    mockPerform.mockReturnValue(result(8, null));
    const { result: hook } = await renderHook(() => useSheetRoller('c1'));
    await act(async () => hook.current.damage(sword, false, true));
    expect(mockPerform.mock.calls.at(-1)[0].expression).toBe('1d10+3');
    await act(async () => hook.current.damage(sword, false, false));
    expect(mockPerform.mock.calls.at(-1)[0].expression).toBe('1d8+5');
    await act(async () => hook.current.damage(sword, true, true));
    expect(mockPerform.mock.calls.at(-1)[0].expression).toBe('2d10+3');
  });
});
