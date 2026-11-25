import '@/i18n';

import { fireEvent, screen } from '@testing-library/react-native';

import EditCharacter from '@/app/(tabs)/characters/[id]/edit';
import LevelUp from '@/app/(tabs)/characters/[id]/level-up';
import type { ClassInfo, ClassLevelInfo } from '@/rules/character/types';
import { planLevelUp } from '@/rules/level-up';
import { settingsDefaults, useSettings } from '@/stores/settings';
import { expectAccessible } from '@/test/a11y';
import { renderWithTheme } from '@/test/render';

import { asiFromPicks, rollDie, toggleAsiPick } from './level-up-ui';

const mockMem = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItemSync: (k: string) => mockMem.get(k) ?? null,
    setItemSync: (k: string, v: string) => void mockMem.set(k, v),
    removeItemSync: (k: string) => mockMem.delete(k),
  },
}));

const mockBack = jest.fn();
const mockApply = jest.fn();
const mockUpdate = jest.fn();
const mockSheet = jest.fn();
let mockPlans: unknown[] = [];

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ id: 'c1' }),
  useRouter: () => ({ back: mockBack, push: jest.fn() }),
  Stack: { Screen: () => null },
}));
jest.mock('./hooks/use-character-sheet', () => ({ useCharacterSheet: () => mockSheet() }));
jest.mock('./hooks/use-feature-details', () => ({
  useFeatureDetails: () => ({
    data: {
      traits: [],
      features: [{ index: 'x', name: 'Extra Attack', desc: '', level: 5, classIndex: 'fighter' }],
    },
  }),
}));
jest.mock('./hooks/use-level-up', () => ({
  useLevelUpPlans: () => ({ data: mockPlans }),
  useApplyLevelUp: () => ({ mutate: mockApply, isPending: false, error: null }),
}));
jest.mock('@/features/characters/hooks/use-characters', () => ({
  useUpdateCharacter: () => ({ mutate: mockUpdate, isPending: false }),
}));

const info = new Map<string, ClassInfo>([
  [
    'fighter',
    {
      index: 'fighter',
      name: 'Fighter',
      hitDie: 10,
      savingThrows: ['str', 'con'],
      proficiencyIndexes: [],
      spellcastingAbility: null,
      multiclass: {
        choose: 1,
        abilities: [
          { ability: 'str', min: 13 },
          { ability: 'dex', min: 13 },
        ],
        proficiencies: ['shields'],
      },
    },
  ],
  [
    'rogue',
    {
      index: 'rogue',
      name: 'Rogue',
      hitDie: 8,
      savingThrows: ['dex', 'int'],
      proficiencyIndexes: [],
      spellcastingAbility: null,
      multiclass: {
        choose: 0,
        abilities: [{ ability: 'dex', min: 12 }],
        proficiencies: ['light-armor'],
        proficiencyChoices: [
          { choose: 1, from: ['skill-stealth', 'skill-acrobatics', 'skill-athletics'] },
        ],
      },
    },
  ],
  [
    'wizard',
    {
      index: 'wizard',
      name: 'Wizard',
      hitDie: 6,
      savingThrows: ['int', 'wis'],
      proficiencyIndexes: [],
      spellcastingAbility: 'int',
      multiclass: { choose: 0, abilities: [{ ability: 'int', min: 13 }], proficiencies: [] },
    },
  ],
]);
const row = (level: number): ClassLevelInfo => ({
  classIndex: 'x',
  subclassIndex: null,
  level,
  featureIndexes: ['x'],
  classSpecific: null,
  spellSlots: null,
  cantripsKnown: null,
  spellsKnown: null,
});
const scores = { str: 16, dex: 12, con: 14, int: 12, wis: 10, cha: 8 };

function plansFor(fighterLevel: number) {
  const classes = [
    {
      classIndex: 'fighter',
      subclassIndex: 'champion',
      level: fighterLevel,
      hpRolls: [] as number[],
    },
  ];
  const make = (classIndex: string) =>
    planLevelUp({
      classes,
      scores,
      classIndex,
      classInfo: info,
      newLevelRow: row(1),
      previousLevelRow: row(1),
      subclassOptions: [],
    });
  return [
    { classIndex: 'fighter', name: 'Fighter', current: true, plan: make('fighter') },
    { classIndex: 'wizard', name: 'Wizard', current: false, plan: make('wizard') },
    { classIndex: 'rogue', name: 'Rogue', current: false, plan: make('rogue') },
  ];
}

const sheetData = {
  sheet: {
    name: 'Brannoc',
    totalLevel: 3,
    skills: {
      athletics: { level: 'proficient' },
      stealth: { level: 'none' },
      acrobatics: { level: 'none' },
    },
    abilities: Object.fromEntries(
      Object.entries(scores).map(([k, v]) => [
        k,
        { score: { value: v }, modifier: Math.floor((v - 10) / 2) },
      ]),
    ),
  },
  aggregate: {
    character: { name: 'Brannoc', alignment: 'Neutral', xp: 900, appearanceNotes: 'Scarred' },
  },
};

beforeEach(() => {
  jest.clearAllMocks();
  useSettings.setState({ ...settingsDefaults });
  mockSheet.mockReturnValue({ isPending: false, data: sheetData });
  mockPlans = plansFor(3);
});

describe('level-up helpers', () => {
  it('builds ASI choices from picks and toggles within the limit', () => {
    expect(asiFromPicks('one', ['str'])).toEqual({ str: 2 });
    expect(asiFromPicks('one', [])).toEqual({});
    expect(asiFromPicks('two', ['str', 'dex', 'con'])).toEqual({ str: 1, dex: 1 });
    expect(toggleAsiPick('one', ['str'], 'dex')).toEqual(['dex']);
    expect(toggleAsiPick('one', ['str'], 'str')).toEqual([]);
    expect(toggleAsiPick('two', ['str', 'dex'], 'con')).toEqual(['str', 'dex']);
    expect(toggleAsiPick('two', ['str'], 'dex')).toEqual(['str', 'dex']);
    expect(rollDie(10, () => 0)).toBe(1);
    expect(rollDie(10, () => 0.999)).toBe(10);
  });
});

describe('Level up screen', () => {
  it('blocks a multiclass the character does not qualify for, and says why', async () => {
    await renderWithTheme(<LevelUp />);
    const wizard = screen.getByLabelText(/^Wizard, Wizard needs Intelligence 13 to multiclass\./);
    expect(wizard.props.accessibilityState.disabled).toBe(true);
    expect(screen.getByLabelText('Level up').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByText('Choose a class to continue.')).toBeTruthy();
  });

  it('a first level in Rogue asks for a skill the character does not have, and needs it picked', async () => {
    await renderWithTheme(<LevelUp />);
    await fireEvent.press(screen.getByLabelText(/^Rogue/));
    expect(screen.getByText(/choose 1 skill proficiency/)).toBeTruthy();
    // Athletics is already known, so it is not offered.
    expect(screen.queryByLabelText('Athletics')).toBeNull();
    expect(screen.getByLabelText('Level up').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByText('Choose 1 skill to gain proficiency in.')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Stealth'));
    expect(screen.getByLabelText('Level up').props.accessibilityState.disabled).toBe(false);
    await fireEvent.press(screen.getByLabelText('Level up'));
    expect(mockApply).toHaveBeenCalledWith(
      expect.objectContaining({ classRef: 'srd:rogue', skills: ['skill-stealth'] }),
      expect.anything(),
    );
  });

  it('a fighter going from 3 to 4 must choose an Ability Score Improvement', async () => {
    await renderWithTheme(<LevelUp />);
    await fireEvent.press(screen.getByLabelText(/^Fighter \(level 3\)/));
    expect(screen.getByText('Ability Score Improvement')).toBeTruthy();
    expect(screen.getByText('Extra Attack')).toBeTruthy();
    expect(screen.getByLabelText('Level up').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByText('Spend exactly 2 points.')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Strength 16'));
    expect(screen.getByLabelText('Level up').props.accessibilityState.disabled).toBe(false);
    await fireEvent.press(screen.getByLabelText('Level up'));
    expect(mockApply).toHaveBeenCalledWith(
      {
        classRef: 'srd:fighter',
        hitDie: 10,
        hpDie: 6,
        hpGain: 8,
        subclassRef: null,
        asi: { str: 2 },
        proficiencies: [],
        skills: [],
      },
      expect.anything(),
    );
  });

  it('supports +1 to two abilities and rejects a score above 20', async () => {
    mockSheet.mockReturnValue({
      isPending: false,
      data: {
        ...sheetData,
        sheet: {
          ...sheetData.sheet,
          abilities: { ...sheetData.sheet.abilities, str: { score: { value: 20 }, modifier: 5 } },
        },
      },
    });
    mockPlans = plansFor(3);
    await renderWithTheme(<LevelUp />);
    await fireEvent.press(screen.getByLabelText(/^Fighter \(level 3\)/));
    await fireEvent.press(screen.getByLabelText('Strength 20'));
    expect(screen.getByText('A score cannot go above 20.')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('+1 to two'));
    await fireEvent.press(screen.getByLabelText('Strength 20'));
    await fireEvent.press(screen.getByLabelText('Dexterity 12'));
    // Strength cannot take even +1 at 20, so this is still not allowed.
    expect(screen.getByText('A score cannot go above 20.')).toBeTruthy();
    expect(screen.getByLabelText('Level up').props.accessibilityState.disabled).toBe(true);
    // Swap Strength for Constitution: +1 Dex and +1 Con is fine.
    await fireEvent.press(screen.getByLabelText('Strength 20'));
    await fireEvent.press(screen.getByLabelText('Constitution 14'));
    expect(screen.getByLabelText('Level up').props.accessibilityState.disabled).toBe(false);
  });
  it('the hit point choice changes the gain', async () => {
    mockPlans = plansFor(4); // level 5: no ASI, so only the hit points matter
    await renderWithTheme(<LevelUp />);
    await fireEvent.press(screen.getByLabelText(/^Fighter \(level 4\)/));
    expect(screen.getByText('You gain 8 hit points (Constitution 2).')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Roll'));
    await fireEvent.press(screen.getByLabelText('Increase Die result'));
    expect(screen.getByLabelText('Level up').props.accessibilityState.disabled).toBe(false);
  });
});

describe('Level up hit points follow the setting', () => {
  it('starts on the average by default', async () => {
    mockPlans = plansFor(4);
    await renderWithTheme(<LevelUp />);
    await fireEvent.press(screen.getByLabelText(/^Fighter \(level 4\)/));
    expect(screen.queryByLabelText('Increase Die result')).toBeNull();
    expect(screen.getByText('You gain 8 hit points (Constitution 2).')).toBeTruthy();
  });

  it('starts on a roll when the setting is Roll', async () => {
    useSettings.setState({ hpMethod: 'roll' });
    mockPlans = plansFor(4);
    await renderWithTheme(<LevelUp />);
    await fireEvent.press(screen.getByLabelText(/^Fighter \(level 4\)/));
    expect(screen.getByLabelText('Increase Die result')).toBeTruthy();
  });

  it('with Choose, starts on the stepper set to the average', async () => {
    useSettings.setState({ hpMethod: 'manual' });
    mockPlans = plansFor(4);
    await renderWithTheme(<LevelUp />);
    await fireEvent.press(screen.getByLabelText(/^Fighter \(level 4\)/));
    expect(screen.getByLabelText('Increase Die result')).toBeTruthy();
    expect(screen.getByText('You gain 8 hit points (Constitution 2).')).toBeTruthy();
  });
});

describe('Edit screen', () => {
  it('starts from the saved values and saves valid changes', async () => {
    await renderWithTheme(<EditCharacter />);
    expect(screen.getByLabelText('Character name').props.value).toBe('Brannoc');
    expect(screen.getByLabelText('Experience points').props.value).toBe('900');
    await fireEvent.changeText(screen.getByLabelText('Character name'), 'Brannoc the Bold');
    await fireEvent.changeText(screen.getByLabelText('Experience points'), '2700');
    await fireEvent.press(screen.getByLabelText('Save changes'));
    expect(mockUpdate).toHaveBeenCalledWith(
      { name: 'Brannoc the Bold', alignment: 'Neutral', xp: 2700, appearanceNotes: 'Scarred' },
      expect.anything(),
    );
  });

  it('will not save an empty name', async () => {
    await renderWithTheme(<EditCharacter />);
    await fireEvent.changeText(screen.getByLabelText('Character name'), '   ');
    expect(screen.getByLabelText('Save changes').props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(screen.getByLabelText('Save changes'));
    expect(mockUpdate).not.toHaveBeenCalled();
  });
});

describe('accessibility', () => {
  it('level-up (with an ability score improvement) and edit have named controls', async () => {
    await renderWithTheme(<LevelUp />);
    await fireEvent.press(screen.getByLabelText(/^Fighter \(level 3\)/));
    expectAccessible();
  });

  it('the edit screen', async () => {
    await renderWithTheme(<EditCharacter />);
    expectAccessible();
  });
});
