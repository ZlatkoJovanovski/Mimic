import '@/i18n';

import { fireEvent, screen } from '@testing-library/react-native';

import Rest from '@/app/(tabs)/characters/[id]/rest';
import type { RestData } from '@/features/rest/rest-data';
import { expectAccessible } from '@/test/a11y';
import { renderWithTheme } from '@/test/render';

import { ResourceTracker } from './components/ResourceTracker';

const mockBack = jest.fn();
const mockRest = jest.fn();
let mockKind = 'short';
let mockData: RestData | null = null;

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ id: 'c1', kind: mockKind }),
  useRouter: () => ({ back: mockBack }),
  Stack: { Screen: () => null },
}));
jest.mock('@/features/sheet/hooks/use-character-sheet', () => ({
  useCharacterSheet: () => ({ isPending: false, data: { ok: true } }),
}));
jest.mock('./hooks/use-rest', () => ({
  useRestData: () => mockData,
  useRestActions: () => ({ rest: { mutate: mockRest, isPending: false, error: null } }),
}));
// A d10 that always rolls 4 (nextInt returns 0-based, so 3 -> 4).
jest.mock('@/features/dice/crypto-rng', () => ({ cryptoRng: { nextInt: () => 3 } }));

const restData = (): RestData => {
  const resources = [
    {
      key: 'action-surge',
      name: 'Action Surge',
      max: 1,
      current: 0,
      resetOn: 'short' as const,
      classIndex: 'fighter',
    },
    {
      key: 'rage',
      name: 'Rage',
      max: 3,
      current: 1,
      resetOn: 'long' as const,
      classIndex: 'barbarian',
    },
  ];
  return {
    defs: resources.map(({ key, name, resetOn, max, classIndex }) => ({
      key,
      name,
      resetOn,
      max,
      classIndex,
    })),
    resources,
    conMod: 2,
    classNames: { fighter: 'Fighter' },
    state: {
      hp: { current: 10, max: 30, temp: 4 },
      exhaustion: 1,
      deathSuccess: 0,
      deathFail: 0,
      hitDice: [{ classIndex: 'fighter', die: 10, total: 3, used: 2 }],
      resources,
      slotsUsed: { standard: 2, pact: 0 },
      concentration: 'srd:bless',
    },
  };
};

beforeEach(() => {
  jest.clearAllMocks();
  mockKind = 'short';
  mockData = restData();
});

describe('Short rest screen', () => {
  it('rolls a hit die, shows the healing and the resources that come back', async () => {
    await renderWithTheme(<Rest />);
    expect(screen.getByText('Fighter d10: 1 of 3 left')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Roll a d10 hit die for Fighter'));
    expect(screen.getByText('Hit die: 4 +2 = 6 hit points')).toBeTruthy();
    expect(screen.getByText('• Hit points 10 → 16')).toBeTruthy();
    expect(screen.getByText('• Action Surge 0 → 1')).toBeTruthy();
    expect(screen.queryByText(/Rage/)).toBeNull(); // a long-rest resource
    // The only die is now spent.
    expect(screen.getByText('Fighter d10: 0 of 3 left')).toBeTruthy();
    expect(
      screen.getByLabelText('Roll a d10 hit die for Fighter').props.accessibilityState.disabled,
    ).toBe(true);
  });

  it('uses the average, can undo, and finishes with the planned patch', async () => {
    await renderWithTheme(<Rest />);
    await fireEvent.press(screen.getByLabelText('Use the average of a d10 hit die for Fighter'));
    expect(screen.getByText('• Hit points 10 → 18')).toBeTruthy(); // 6 + 2
    await fireEvent.press(screen.getByLabelText('Undo last die'));
    expect(screen.queryByText('• Hit points 10 → 18')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Use the average of a d10 hit die for Fighter'));
    await fireEvent.press(screen.getByLabelText('Finish short rest'));
    expect(mockRest).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'short',
        plan: expect.objectContaining({
          patch: expect.objectContaining({
            hpCurrent: 18,
            hitDiceUsed: { fighter: 3 },
            resources: { 'action-surge': 1 },
          }),
        }),
      }),
      expect.anything(),
    );
  });

  it('a short rest keeps concentration, exhaustion and temporary hit points', async () => {
    await renderWithTheme(<Rest />);
    await fireEvent.press(screen.getByLabelText('Finish short rest'));
    const plan = mockRest.mock.calls[0]![0].plan.patch;
    expect(plan).toMatchObject({ hpTemp: 4, exhaustion: 1, concentration: 'srd:bless' });
  });
});

describe('Long rest screen', () => {
  beforeEach(() => {
    mockKind = 'long';
  });

  it('summarises everything that is restored before confirming', async () => {
    await renderWithTheme(<Rest />);
    for (const line of [
      '• Hit points 10 → 30',
      '• Temporary hit points (4) end',
      '• Regain 1 hit dice',
      '• Action Surge 0 → 1',
      '• Rage 1 → 3',
      '• All spell slots restored',
      '• Exhaustion 1 → 0',
      '• Concentration ends',
    ]) {
      expect(screen.getByText(line)).toBeTruthy();
    }
    expect(screen.queryByLabelText('Roll a d10 hit die for Fighter')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Finish long rest'));
    expect(mockRest.mock.calls[0]![0].kind).toBe('long');
    expect(mockRest.mock.calls[0]![0].plan.patch).toMatchObject({
      hpCurrent: 30,
      concentration: null,
    });
  });
});

describe('Resource tracker', () => {
  it('shows uses left and changes them', async () => {
    const onChange = jest.fn();
    await renderWithTheme(<ResourceTracker resources={restData().resources} onChange={onChange} />);
    expect(screen.getByText('1 of 3 left')).toBeTruthy();
    expect(screen.getByText('Back after a long rest')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Increase Rage: 1 of 3'));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ key: 'rage' }), 2);
  });
});

describe('accessibility', () => {
  it('the short rest screen has named controls', async () => {
    await renderWithTheme(<Rest />);
    await fireEvent.press(screen.getByLabelText('Roll a d10 hit die for Fighter'));
    expectAccessible();
  });

  it('the long rest screen has named controls', async () => {
    mockKind = 'long';
    await renderWithTheme(<Rest />);
    expectAccessible();
  });
});
