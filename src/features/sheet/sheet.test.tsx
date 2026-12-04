import '@/i18n';

import { fireEvent, screen } from '@testing-library/react-native';

import CharacterSheet from '@/app/(tabs)/characters/[id]';
import { deriveCharacter } from '@/rules/character/derive';
import { emptyLookups, type CharacterSnapshot } from '@/rules/character/types';
import { expectAccessible } from '@/test/a11y';
import { renderWithTheme } from '@/test/render';

import { parseTab } from './tabs';

const mockSetParams = jest.fn();
const mockPush = jest.fn();
let mockParams: { id: string; tab?: string } = { id: 'c1' };
const mockSheetQuery = jest.fn();

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
  useRouter: () => ({ setParams: mockSetParams, push: mockPush }),
  Stack: { Screen: () => null },
}));
jest.mock('./hooks/use-character-sheet', () => ({ useCharacterSheet: () => mockSheetQuery() }));
const mockActions = {
  setHp: jest.fn(),
  setExhaustion: jest.fn(),
  setInspiration: jest.fn(),
  setCondition: jest.fn(),
};
jest.mock('./hooks/use-feature-details', () => ({
  useFeatureDetails: () => ({
    data: {
      traits: [
        {
          index: 'darkvision',
          name: 'Darkvision',
          desc: 'You can see in dim light.',
          level: null,
          classIndex: null,
        },
      ],
      features: [
        {
          index: 'second-wind',
          name: 'Second Wind',
          desc: 'Regain **1d10** hit points.',
          level: 1,
          classIndex: 'fighter',
        },
        {
          index: 'action-surge-1-use',
          name: 'Action Surge',
          desc: 'Take one additional action.',
          level: 2,
          classIndex: 'fighter',
        },
      ],
    },
  }),
}));
const mockRoller = {
  message: null as string | null,
  dismiss: jest.fn(),
  check: jest.fn(),
  attack: jest.fn(),
  damage: jest.fn(),
};
jest.mock('@/features/spells/hooks/use-spellcasting', () => ({
  useSpellcasting: () => null,
  useSpellActions: () => ({ endConcentration: { mutate: jest.fn() } }),
}));
jest.mock('@/features/inventory/hooks/use-inventory', () => ({
  useInventory: () => null,
  useInventoryActions: () => ({}),
}));
jest.mock('@/features/rest/hooks/use-rest', () => ({
  useRestData: () => null,
  useRestActions: () => ({ resource: { mutate: jest.fn() } }),
}));
jest.mock('@/features/journal/components/CharacterNotes', () => ({ CharacterNotes: () => null }));
jest.mock('./hooks/use-sheet-roller', () => ({ useSheetRoller: () => mockRoller }));
jest.mock('./hooks/use-sheet-actions', () => ({ useSheetActions: () => mockActions }));
jest.mock('@/features/compendium/hooks/use-srd', () => ({
  useConditions: () => ({
    data: [
      { index: 'poisoned', name: 'Poisoned' },
      { index: 'prone', name: 'Prone' },
    ],
  }),
}));

const lookups = emptyLookups();
lookups.classes.set('fighter', {
  index: 'fighter',
  name: 'Fighter',
  hitDie: 10,
  savingThrows: ['str', 'con'],
  proficiencyIndexes: ['saving-throw-str', 'saving-throw-con', 'all-armor'],
  spellcastingAbility: null,
});
lookups.equipment.set('chain-mail', {
  index: 'chain-mail',
  name: 'Chain Mail',
  category: 'armor',
  weight: 55,
  armor: { name: 'Chain Mail', category: 'Heavy', base: 16, dexBonus: false, maxBonus: null },
  weapon: null,
});

const snapshot: CharacterSnapshot = {
  name: 'Brannoc',
  raceIndex: null,
  subraceIndex: null,
  backgroundIndex: null,
  customBackground: null,
  abilities: { str: 16, dex: 14, con: 15, int: 10, wis: 12, cha: 8 },
  classes: [{ classIndex: 'fighter', subclassIndex: null, level: 1, hpRolls: [] }],
  choices: {},
  proficiencies: [
    { kind: 'skill', ref: 'athletics', level: 'proficient', source: 'class' },
    { kind: 'skill', ref: 'stealth', level: 'expertise', source: 'custom' },
  ],
  modifiers: [{ target: 'ac', op: 'add', value: 1, label: 'Ring of Protection', active: true }],
  inventory: [
    {
      itemIndex: 'chain-mail',
      name: 'Chain Mail',
      quantity: 1,
      weightEach: null,
      equipped: true,
      attuned: false,
    },
  ],
  coins: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 },
  hp: { current: 9, temp: 0, maxOverride: null },
  xp: 0,
  settings: { encumbranceVariant: 'standard', coinWeight: false },
};
const sheet = deriveCharacter(snapshot, lookups);

const aggregate = (over: Record<string, unknown> = {}) => ({
  character: { deathSuccess: 0, deathFail: 0, exhaustion: 0, inspiration: 0, ...over },
  conditions: [{ conditionRef: 'srd:poisoned' }],
});

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = { id: 'c1' };
  mockSheetQuery.mockReturnValue({
    isPending: false,
    data: {
      sheet,
      raceName: 'Human',
      classLine: 'Fighter 1',
      aggregate: aggregate(),
      snapshot,
      subclassNames: [],
      homebrewFeatures: [],
    },
  });
});

describe('parseTab', () => {
  it('falls back to the overview for unknown values', () => {
    expect(parseTab('skills')).toBe('skills');
    expect(parseTab(['combat', 'x'])).toBe('combat');
    expect(parseTab('nope')).toBe('overview');
    expect(parseTab(undefined)).toBe('overview');
  });
});

describe('Character sheet', () => {
  it('shows the headline numbers, ability scores and saving throws', async () => {
    await renderWithTheme(<CharacterSheet />);
    expect(screen.getByText('Brannoc')).toBeTruthy();
    expect(screen.getByText('Human Fighter 1')).toBeTruthy();
    expect(screen.getByLabelText('Hit points 9 of 12')).toBeTruthy();
    expect(screen.getByLabelText('AC 17')).toBeTruthy(); // chain mail 16 (heavy armor ignores Dex) + ring 1
    expect(screen.getByLabelText('Strength 16, modifier +3')).toBeTruthy();
    expect(screen.getByLabelText('Strength saving throw +5, proficient')).toBeTruthy();
    expect(screen.getByLabelText('Dexterity saving throw +2')).toBeTruthy();
  });

  it('every number opens its breakdown', async () => {
    await renderWithTheme(<CharacterSheet />);
    await fireEvent.press(screen.getByLabelText('AC 17'));
    expect(screen.getByText('Armor class')).toBeTruthy();
    expect(screen.getByText('Chain Mail')).toBeTruthy();
    expect(screen.getByText('Ring of Protection')).toBeTruthy();
    expect(screen.getByLabelText('Total 17')).toBeTruthy();
  });

  it('shows the ability score breakdown and the saving throw breakdown', async () => {
    await renderWithTheme(<CharacterSheet />);
    await fireEvent.press(screen.getByLabelText('Strength 16, modifier +3'));
    expect(screen.getByText('Strength score')).toBeTruthy();
    expect(screen.getByText('Base score')).toBeTruthy();
    expect(screen.getByLabelText('Total 16')).toBeTruthy();
  });

  it('switches tabs through the tab parameter and lists every skill', async () => {
    await renderWithTheme(<CharacterSheet />);
    await fireEvent.press(screen.getByLabelText('Skills'));
    expect(mockSetParams).toHaveBeenCalledWith({ tab: 'skills' });

    mockParams = { id: 'c1', tab: 'skills' };
    await renderWithTheme(<CharacterSheet />);
    expect(screen.getAllByText('Athletics').length).toBeGreaterThan(0);
    expect(screen.getByLabelText('Athletics +5, proficient')).toBeTruthy();
    expect(screen.getByLabelText('Stealth +6, expertise')).toBeTruthy(); // Dex +2, expertise +4
    expect(screen.getByLabelText('Perception +1')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Stealth +6, expertise'));
    expect(screen.getByText('Expertise')).toBeTruthy();
  });

  it('rolls a skill check with its bonus from the roll button', async () => {
    mockParams = { id: 'c1', tab: 'skills' };
    await renderWithTheme(<CharacterSheet />);
    await fireEvent.press(screen.getByLabelText('Roll d20 for Stealth'));
    expect(mockRoller.check).toHaveBeenCalledWith('Stealth', 6, false);
  });

  it('shows a message when the character does not exist', async () => {
    mockSheetQuery.mockReturnValue({ isPending: false, data: null });
    await renderWithTheme(<CharacterSheet />);
    expect(screen.getByText('Character not found')).toBeTruthy();
  });
});

describe('Combat tab', () => {
  beforeEach(() => {
    mockParams = { id: 'c1', tab: 'combat' };
  });

  it('shows hit points, the unarmed strike and the conditions', async () => {
    await renderWithTheme(<CharacterSheet />);
    expect(screen.getByLabelText('Hit points 9 of 12')).toBeTruthy();
    expect(screen.getByText('Unarmed strike')).toBeTruthy();
    expect(screen.getByText('1 + 3 bludgeoning')).toBeTruthy();
    expect(screen.getByLabelText('Poisoned').props.accessibilityState.selected).toBe(true);
    expect(screen.getByLabelText('Prone').props.accessibilityState.selected).toBe(false);
  });

  it('rolls attack, damage and critical damage for a weapon', async () => {
    await renderWithTheme(<CharacterSheet />);
    await fireEvent.press(screen.getByLabelText('Roll attack with Unarmed strike'));
    expect(mockRoller.attack).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Unarmed strike' }),
    );
    await fireEvent.press(screen.getByLabelText('Roll damage for Unarmed strike'));
    expect(mockRoller.damage).toHaveBeenLastCalledWith(expect.anything(), false, false);
    await fireEvent.press(screen.getByLabelText('Roll critical hit damage for Unarmed strike'));
    expect(mockRoller.damage).toHaveBeenLastCalledWith(expect.anything(), true, false);
  });

  it('damage goes through the HP rules and is saved', async () => {
    await renderWithTheme(<CharacterSheet />);
    await fireEvent.changeText(screen.getByLabelText('Amount'), '4');
    await fireEvent.press(screen.getByLabelText('Damage'));
    expect(mockActions.setHp).toHaveBeenCalledWith({
      current: 5,
      temp: 0,
      max: 12,
      deathSuccess: 0,
      deathFail: 0,
    });
  });

  it('toggles conditions, exhaustion and inspiration', async () => {
    await renderWithTheme(<CharacterSheet />);
    await fireEvent.press(screen.getByLabelText('Prone'));
    expect(mockActions.setCondition).toHaveBeenCalledWith('srd:prone', true);
    await fireEvent.press(screen.getByLabelText('Poisoned'));
    expect(mockActions.setCondition).toHaveBeenCalledWith('srd:poisoned', false);
    await fireEvent.press(screen.getByLabelText('Increase Exhaustion'));
    expect(mockActions.setExhaustion).toHaveBeenCalledWith(1);
    await fireEvent.press(screen.getByLabelText('Inspiration'));
    expect(mockActions.setInspiration).toHaveBeenCalledWith(true);
  });
});

describe('Features tab', () => {
  beforeEach(() => {
    mockParams = { id: 'c1', tab: 'features' };
  });

  it('lists proficiencies, racial traits and class features by level', async () => {
    await renderWithTheme(<CharacterSheet />);
    expect(screen.getByText('Armor')).toBeTruthy();
    expect(screen.getByText('All Armor')).toBeTruthy();
    expect(screen.getByText('Racial traits')).toBeTruthy();
    expect(screen.getByText('Darkvision')).toBeTruthy();
    expect(screen.getByText('Class features')).toBeTruthy();
    expect(screen.getByText('Second Wind')).toBeTruthy();
    expect(screen.getByText('Action Surge')).toBeTruthy();
  });

  it('expands a feature to show its text', async () => {
    await renderWithTheme(<CharacterSheet />);
    expect(screen.queryByText('Take one additional action.')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Action Surge'));
    expect(screen.getByText('Take one additional action.')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Action Surge'));
    expect(screen.queryByText('Take one additional action.')).toBeNull();
  });

  it('opens the modifiers screen', async () => {
    await renderWithTheme(<CharacterSheet />);
    await fireEvent.press(screen.getByLabelText('Manage modifiers'));
    expect(mockPush).toHaveBeenCalledWith('/characters/c1/modifiers');
  });
});

describe('accessibility', () => {
  it.each(['overview', 'skills', 'combat', 'features'])(
    'the %s tab has named controls',
    async (tab) => {
      mockParams = { id: 'c1', tab };
      await renderWithTheme(<CharacterSheet />);
      expectAccessible();
    },
  );
});
