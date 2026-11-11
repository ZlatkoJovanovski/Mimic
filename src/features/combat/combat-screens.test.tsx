import '@/i18n';

import { fireEvent, screen } from '@testing-library/react-native';

import AddCombatants from '@/app/(tabs)/combat/[encounterId]/add';
import EncounterScreen from '@/app/(tabs)/combat/[encounterId]';
import CombatScreen from '@/app/(tabs)/combat';
import type { Combatant, EncounterView } from '@/db/user/repos/encounters';
import { expectAccessible } from '@/test/a11y';
import { renderWithTheme } from '@/test/render';

const mockPush = jest.fn();
const mockActions = {
  add: { mutate: jest.fn(), error: null },
  update: { mutate: jest.fn(), error: null },
  hp: { mutate: jest.fn(), error: null },
  remove: { mutate: jest.fn() },
  start: { mutate: jest.fn(), error: null },
  turn: { mutate: jest.fn(), error: null },
  end: { mutate: jest.fn() },
  rollInitiative: { mutate: jest.fn() },
};
const mockCreate = jest.fn();
const mockDelete = jest.fn();
let mockView: EncounterView | null = null;
let mockEncounters: unknown[] = [];

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  useLocalSearchParams: () => ({ encounterId: 'e1' }),
  Stack: { Screen: () => null },
}));
jest.mock('./hooks/use-encounters', () => ({
  useEncounter: () => ({ isPending: false, data: mockView }),
  useEncounters: () => ({ data: mockEncounters }),
  useCreateEncounter: () => ({ mutate: mockCreate, error: null, isPending: false }),
  useDeleteEncounter: () => ({ mutate: mockDelete }),
  useEncounterActions: () => mockActions,
  useMonsterSearch: () => ({
    data: [
      {
        index: 'goblin',
        name: 'Goblin',
        cr: 0.25,
        ac: 15,
        hp: 7,
        hpDice: '2d6',
        stats: { dex: 14 },
      },
    ],
  }),
}));
jest.mock('@/features/compendium/hooks/use-srd', () => ({
  useConditions: () => ({
    data: [
      { index: 'prone', name: 'Prone' },
      { index: 'poisoned', name: 'Poisoned' },
    ],
  }),
}));
jest.mock('@/features/characters/hooks/use-character-cards', () => ({
  useCharacterCards: () => ({
    data: [
      {
        id: 'c1',
        name: 'Elara',
        subtitle: 'High Elf Wizard 3',
        hpCurrent: 9,
        hpMax: 18,
        hpTemp: 2,
        totalLevel: 3,
        armorClass: 13,
        initiative: 2,
      },
    ],
  }),
}));
jest.mock('@/features/dice/crypto-rng', () => ({ cryptoRng: { nextInt: () => 0 } }));

const combatant = (over: Partial<Combatant>): Combatant => ({
  id: 'x',
  encounterId: 'e1',
  kind: 'monster',
  ref: null,
  name: 'Goblin',
  initiative: 12,
  initBonus: 2,
  hpCurrent: 7,
  hpMax: 7,
  hpTemp: 0,
  ac: 15,
  conditions: [],
  hidden: 0,
  sort: 0,
  createdAt: 1,
  updatedAt: 1,
  ...over,
});

const view = (status: 'setup' | 'active' | 'ended', turnIndex = 0): EncounterView => ({
  encounter: {
    id: 'e1',
    campaignId: null,
    name: 'Ambush',
    round: 2,
    turnIndex,
    status,
    createdAt: 1,
    updatedAt: 1,
  },
  combatants: [
    combatant({
      id: 'a',
      name: 'Elara',
      kind: 'character',
      ref: 'c1',
      initiative: 18,
      hpCurrent: 9,
      hpMax: 18,
      hpTemp: 2,
      ac: 13,
    }),
    combatant({ id: 'b', name: 'Goblin 1', conditions: ['srd:prone'] }),
    combatant({ id: 'c', name: 'Goblin 2', initiative: null, hpCurrent: 0 }),
  ],
});

beforeEach(() => {
  jest.clearAllMocks();
  mockView = view('active', 1);
  mockEncounters = [];
});

describe('Encounter list', () => {
  it('creates an encounter and opens it', async () => {
    await renderWithTheme(<CombatScreen />);
    expect(screen.getByText('No encounters yet')).toBeTruthy();
    expect(screen.getByLabelText('Create encounter').props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(screen.getByLabelText('New encounter'), 'Goblin ambush');
    await fireEvent.press(screen.getByLabelText('Create encounter'));
    expect(mockCreate).toHaveBeenCalledWith('Goblin ambush', expect.anything());
    mockCreate.mock.calls[0]![1].onSuccess('e9');
    expect(mockPush).toHaveBeenCalledWith('/combat/e9');
  });

  it('lists encounters with their state, and opens or deletes one', async () => {
    mockEncounters = [{ id: 'e1', name: 'Ambush', status: 'active', round: 3 }];
    await renderWithTheme(<CombatScreen />);
    expect(screen.getByText('In progress · Round 3')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Open Ambush'));
    expect(mockPush).toHaveBeenCalledWith('/combat/e1');
    await fireEvent.press(screen.getByLabelText('Delete Ambush'));
    expect(mockDelete).toHaveBeenCalledWith('e1');
  });
});

describe('Encounter screen', () => {
  it('shows the round, the current turn and the initiative list', async () => {
    await renderWithTheme(<EncounterScreen />);
    expect(screen.getByText('Round 2')).toBeTruthy();
    expect(screen.getByText("Goblin 1's turn")).toBeTruthy();
    const current = screen.getByLabelText(/^Goblin 1\..*current turn$/);
    expect(current.props.accessibilityState.selected).toBe(true);
    expect(
      screen.getByLabelText(/^Goblin 2\. initiative not rolled.*at 0 hit points/),
    ).toBeTruthy();
    expect(
      screen.getByLabelText(/^Elara\. initiative 18\. HP 9\/18\. AC 13\. 2 temporary hit points$/),
    ).toBeTruthy();
    expect(screen.getByLabelText(/Goblin 1.*Prone/)).toBeTruthy();
  });

  it('moves through turns and ends the encounter', async () => {
    await renderWithTheme(<EncounterScreen />);
    await fireEvent.press(screen.getByLabelText('Next turn'));
    expect(mockActions.turn.mutate).toHaveBeenCalledWith('next');
    await fireEvent.press(screen.getByLabelText('Previous turn'));
    expect(mockActions.turn.mutate).toHaveBeenLastCalledWith('previous');
    await fireEvent.press(screen.getByLabelText('End encounter'));
    expect(mockActions.end.mutate).toHaveBeenCalled();
  });

  it('starts from setup and rolls initiative', async () => {
    mockView = view('setup');
    await renderWithTheme(<EncounterScreen />);
    await fireEvent.press(screen.getByLabelText('Start combat'));
    expect(mockActions.start.mutate).toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText('Roll missing initiative'));
    expect(mockActions.rollInitiative.mutate).toHaveBeenLastCalledWith({
      all: false,
      targets: mockView.combatants,
    });
    await fireEvent.press(screen.getByLabelText('Roll initiative for all'));
    expect(mockActions.rollInitiative.mutate).toHaveBeenLastCalledWith(
      expect.objectContaining({ all: true }),
    );
  });

  it('an ended encounter offers no turn or add controls', async () => {
    mockView = view('ended');
    await renderWithTheme(<EncounterScreen />);
    expect(screen.getByText('Ended after 2 rounds')).toBeTruthy();
    expect(screen.queryByLabelText('Next turn')).toBeNull();
    expect(screen.queryByLabelText('Add combatants')).toBeNull();
  });

  it('opens the add screen', async () => {
    await renderWithTheme(<EncounterScreen />);
    await fireEvent.press(screen.getByLabelText('Add combatants'));
    expect(mockPush).toHaveBeenCalledWith('/combat/e1/add');
  });

  it('applies damage, healing and temporary hit points from the combatant sheet', async () => {
    await renderWithTheme(<EncounterScreen />);
    await fireEvent.press(screen.getByLabelText(/^Goblin 1\./));
    expect(screen.getByLabelText('Damage').props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(screen.getByLabelText('Amount'), '4');
    await fireEvent.press(screen.getByLabelText('Damage'));
    expect(mockActions.hp.mutate).toHaveBeenLastCalledWith({
      id: 'b',
      change: { type: 'damage', amount: 4 },
    });
    await fireEvent.changeText(screen.getByLabelText('Amount'), '3');
    await fireEvent.press(screen.getByLabelText('Heal'));
    expect(mockActions.hp.mutate).toHaveBeenLastCalledWith({
      id: 'b',
      change: { type: 'heal', amount: 3 },
    });
    await fireEvent.changeText(screen.getByLabelText('Amount'), '5');
    await fireEvent.press(screen.getByLabelText('Temp HP'));
    expect(mockActions.hp.mutate).toHaveBeenLastCalledWith({
      id: 'b',
      change: { type: 'temp', amount: 5 },
    });
  });

  it('sets initiative, toggles conditions and removes a combatant', async () => {
    await renderWithTheme(<EncounterScreen />);
    await fireEvent.press(screen.getByLabelText(/^Goblin 1\./));
    await fireEvent.changeText(screen.getByLabelText('Initiative'), '17');
    await fireEvent.press(screen.getByLabelText('Set initiative'));
    expect(mockActions.update.mutate).toHaveBeenLastCalledWith({
      id: 'b',
      patch: { initiative: 17 },
    });
    await fireEvent.press(screen.getByLabelText('Poisoned'));
    expect(mockActions.update.mutate).toHaveBeenLastCalledWith({
      id: 'b',
      patch: { conditions: ['srd:prone', 'srd:poisoned'] },
    });
    await fireEvent.press(screen.getByLabelText('Prone'));
    expect(mockActions.update.mutate).toHaveBeenLastCalledWith({
      id: 'b',
      patch: { conditions: [] },
    });
    await fireEvent.press(screen.getByLabelText('Remove from encounter'));
    expect(mockActions.remove.mutate).toHaveBeenCalledWith('b');
  });
});

describe('Add combatants', () => {
  beforeEach(() => {
    mockView = { ...view('setup'), combatants: [] };
  });

  it('adds a party member with their sheet values', async () => {
    await renderWithTheme(<AddCombatants />);
    await fireEvent.press(screen.getByLabelText('Add Elara'));
    expect(mockActions.add.mutate).toHaveBeenCalledWith(
      [
        {
          kind: 'character',
          ref: 'c1',
          name: 'Elara',
          initBonus: 2,
          hpCurrent: 9,
          hpMax: 18,
          hpTemp: 2,
          ac: 13,
        },
      ],
      expect.anything(),
    );
  });

  it('does not add a party member twice', async () => {
    mockView = view('setup');
    await renderWithTheme(<AddCombatants />);
    expect(screen.getByLabelText('Add Elara').props.accessibilityState.disabled).toBe(true);
  });

  it('adds several numbered monsters with their Dexterity bonus', async () => {
    await renderWithTheme(<AddCombatants />);
    await fireEvent.press(screen.getByLabelText('Monsters'));
    await fireEvent.press(screen.getByLabelText('Increase How many'));
    await fireEvent.press(screen.getByLabelText('Increase How many'));
    await fireEvent.press(screen.getByLabelText('Add Goblin'));
    const [list] = mockActions.add.mutate.mock.calls[0]!;
    expect(list.map((c: { name: string }) => c.name)).toEqual(['Goblin 1', 'Goblin 2', 'Goblin 3']);
    expect(list[0]).toMatchObject({
      kind: 'monster',
      ref: 'srd:goblin',
      initBonus: 2,
      hpMax: 7,
      ac: 15,
    });
  });

  it('rolls hit points when asked', async () => {
    await renderWithTheme(<AddCombatants />);
    await fireEvent.press(screen.getByLabelText('Monsters'));
    await fireEvent.press(screen.getByLabelText('Roll HP'));
    await fireEvent.press(screen.getByLabelText('Add Goblin'));
    // The mocked dice always roll their minimum: 2d6 = 2.
    expect(mockActions.add.mutate.mock.calls[0]![0][0].hpMax).toBe(2);
  });

  it('adds a custom combatant', async () => {
    await renderWithTheme(<AddCombatants />);
    await fireEvent.press(screen.getByLabelText('Custom'));
    expect(screen.getByLabelText('Add custom combatant').props.accessibilityState.disabled).toBe(
      true,
    );
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Trap');
    await fireEvent.changeText(screen.getByLabelText('Hit points'), '20');
    await fireEvent.press(screen.getByLabelText('Add custom combatant'));
    expect(mockActions.add.mutate).toHaveBeenCalledWith(
      [{ kind: 'custom', name: 'Trap', hpMax: 20, ac: 10, initBonus: 0 }],
      expect.anything(),
    );
  });
});

describe('accessibility', () => {
  it('the list, the encounter, its sheet and the add screen have named controls', async () => {
    mockEncounters = [{ id: 'e1', name: 'Ambush', status: 'active', round: 3 }];
    await renderWithTheme(<CombatScreen />);
    expectAccessible();
  });

  it('the encounter screen and the combatant sheet', async () => {
    await renderWithTheme(<EncounterScreen />);
    expectAccessible();
    await fireEvent.press(screen.getByLabelText(/^Goblin 1\./));
    expectAccessible();
  });

  it.each(['Party', 'Monsters', 'Custom'])('the add screen, %s tab', async (tab) => {
    mockView = { ...view('setup'), combatants: [] };
    await renderWithTheme(<AddCombatants />);
    await fireEvent.press(screen.getByLabelText(tab));
    expectAccessible();
  });
});
