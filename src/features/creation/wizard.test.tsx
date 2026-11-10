import '@/i18n';

import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import NewCharacterBasics from '@/app/(tabs)/characters/new';
import type { Choice } from '@/domain/srd';
import { renderWithTheme } from '@/test/render';

import { omitByPrefix } from './choices';
import { ChoicePicker } from './components/ChoicePicker';
import { OptionCard } from './components/OptionCard';
import type { ClassCreationData } from './draft';
import { hasSpellStep, nextStep, previousStep, stepPosition, stepRoute, stepsFor } from './steps';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

const mockMem = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItemSync: (k: string) => mockMem.get(k) ?? null,
    setItemSync: (k: string, v: string) => void mockMem.set(k, v),
    removeItemSync: (k: string) => mockMem.delete(k),
  },
}));

const cls = (over: Partial<ClassCreationData> = {}): ClassCreationData => ({
  index: 'fighter',
  name: 'Fighter',
  hitDie: 10,
  proficiencyChoices: [],
  featureChoices: [],
  equipmentChoices: [],
  fixedEquipment: [],
  level1Subclasses: [],
  spellcastingAbility: null,
  cantripsKnown: 0,
  spellsKnown: null,
  slots: 0,
  ...over,
});

describe('wizard steps', () => {
  it('Quick mode skips straight from class to review', () => {
    expect(stepsFor('quick', cls())).toEqual(['index', 'race', 'class', 'review']);
    expect(nextStep('quick', cls(), 'class')).toBe('review');
  });

  it('Guided mode includes spells only for casters', () => {
    expect(stepsFor('guided', cls())).not.toContain('spells');
    const wizard = cls({ index: 'wizard', slots: 2, cantripsKnown: 3 });
    expect(stepsFor('guided', wizard)).toContain('spells');
    expect(nextStep('guided', wizard, 'equipment')).toBe('spells');
    expect(nextStep('guided', cls(), 'equipment')).toBe('review');
    expect(hasSpellStep(null)).toBe(false);
  });

  it('navigates forward, back and reports position', () => {
    expect(nextStep('guided', null, 'index')).toBe('race');
    expect(nextStep('quick', null, 'review')).toBeNull();
    expect(previousStep('guided', null, 'race')).toBe('index');
    expect(previousStep('guided', null, 'index')).toBeNull();
    expect(stepPosition('quick', null, 'class')).toEqual({ index: 3, total: 4 });
    expect(stepRoute('index')).toBe('/characters/new');
    expect(stepRoute('abilities')).toBe('/characters/new/abilities');
  });
});

describe('omitByPrefix', () => {
  it('drops keys with the given prefixes', () => {
    expect(
      omitByPrefix({ 'race:a': ['x'], 'class:b': ['y'], 'feature:c': ['z'] }, 'race:', 'feature:'),
    ).toEqual({
      'class:b': ['y'],
    });
  });
});

describe('OptionCard', () => {
  it('exposes radio or checkbox semantics and its selected state', async () => {
    const onPress = jest.fn();
    const { rerender } = await renderWithTheme(
      <OptionCard title="Elf" subtitle="Medium" selected={false} onPress={onPress} />,
    );
    expect(
      screen.getByRole('radio', { name: 'Elf, Medium' }).props.accessibilityState.checked,
    ).toBe(false);
    await fireEvent.press(screen.getByRole('radio'));
    expect(onPress).toHaveBeenCalledTimes(1);
    await rerender(<OptionCard title="Elf" selected multi onPress={onPress} />);
    expect(screen.getByRole('checkbox').props.accessibilityState.checked).toBe(true);
  });

  it('does not fire when disabled', async () => {
    const onPress = jest.fn();
    await renderWithTheme(
      <OptionCard title="Locked" selected={false} disabled onPress={onPress} />,
    );
    await fireEvent.press(screen.getByLabelText('Locked'));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('ChoicePicker', () => {
  const choice: Choice = {
    id: 'skills',
    choose: 2,
    options: [
      { ref: 'skill-athletics', label: 'Athletics' },
      { ref: 'skill-history', label: 'History' },
      { ref: 'skill-stealth', label: 'Stealth' },
      {
        ref: 'group:tools',
        label: 'One kind of tool',
        choose: 1,
        options: [{ ref: 'x', label: 'x' }],
      },
    ],
  };

  it('enforces the limit of N picks', async () => {
    const onChange = jest.fn();
    await renderWithTheme(
      <ChoicePicker
        choice={choice}
        picked={['skill-athletics', 'skill-history']}
        onChange={onChange}
      />,
    );
    expect(screen.getByText('2 of 2')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Stealth'));
    expect(onChange).toHaveBeenLastCalledWith(['skill-athletics', 'skill-history']); // at the limit: no change
    await fireEvent.press(screen.getByLabelText('History'));
    expect(onChange).toHaveBeenLastCalledWith(['skill-athletics']);
  });

  it('adds a pick and greys out taken options and nested groups', async () => {
    const onChange = jest.fn();
    await renderWithTheme(
      <ChoicePicker
        choice={choice}
        picked={['skill-athletics']}
        onChange={onChange}
        taken={new Set(['skill-stealth'])}
      />,
    );
    expect(screen.getByText('1 of 2')).toBeTruthy();
    expect(screen.getByLabelText('Stealth, Already chosen').props.accessibilityState.disabled).toBe(
      true,
    );
    expect(
      screen.getByLabelText('One kind of tool, Decide later').props.accessibilityState.disabled,
    ).toBe(true);
    await fireEvent.press(screen.getByLabelText('History'));
    expect(onChange).toHaveBeenCalledWith(['skill-athletics', 'skill-history']);
  });
});

describe('Basics step', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockMem.clear();
  });

  it('requires a name before continuing, then goes to the race step', async () => {
    await renderWithTheme(<NewCharacterBasics />);
    expect(screen.getByText('Step 1 of 4')).toBeTruthy();
    expect(screen.getByLabelText('Next').props.accessibilityState.disabled).toBe(true);

    await fireEvent.changeText(screen.getByLabelText('Character name'), 'Elara');
    await waitFor(() =>
      expect(screen.getByLabelText('Next').props.accessibilityState.disabled).toBe(false),
    );
    await fireEvent.press(screen.getByLabelText('Next'));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/characters/new/race'));
  });

  it('switching to Guided mode changes the step count and help text', async () => {
    await renderWithTheme(<NewCharacterBasics />);
    await fireEvent.press(screen.getByLabelText('Guided'));
    await waitFor(() => expect(screen.getByText('Step 1 of 8')).toBeTruthy());
    expect(screen.getByText(/Walk through every step/)).toBeTruthy();
  });
});
