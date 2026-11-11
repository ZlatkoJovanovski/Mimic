import '@/i18n';

import { fireEvent, screen } from '@testing-library/react-native';

import HomebrewHome from '@/app/(tabs)/more/homebrew';
import HomebrewScreen from '@/app/(tabs)/more/homebrew/[kind]/[id]';
import type { HomebrewEntry } from '@/db/user/repos/homebrew';
import { expectAccessible } from '@/test/a11y';
import { renderWithTheme } from '@/test/render';

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockCreate = jest.fn();
const mockUpdate = jest.fn();
const mockRemove = jest.fn();
let mockParams: Record<string, string> = { kind: 'item', id: 'new' };
let mockEntries: HomebrewEntry[] = [];
let mockEntry: HomebrewEntry | null = null;

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
  useLocalSearchParams: () => mockParams,
  Stack: { Screen: () => null },
}));
jest.mock('./hooks/use-homebrew', () => ({
  useHomebrewList: () => ({ data: mockEntries }),
  useHomebrew: () => ({ data: mockEntry, isPending: false }),
  useHomebrewActions: () => ({
    create: { mutate: mockCreate, isPending: false, error: null },
    update: { mutate: mockUpdate, isPending: false, error: null },
    remove: { mutate: mockRemove },
  }),
}));

const shieldEntry = (): HomebrewEntry =>
  ({
    id: 'h1',
    kind: 'item',
    name: 'Shield +1',
    createdAt: 1,
    updatedAt: 1,
    data: {
      desc: '',
      category: 'armor',
      weight: 6,
      costCp: null,
      armor: { category: 'Shield', base: 2, dexBonus: false, maxBonus: null, strMinimum: 0 },
      weapon: null,
      magic: null,
      modifiers: [{ target: 'ac', op: 'add', value: 1, label: '' }],
    },
  }) as HomebrewEntry;

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = { kind: 'item', id: 'new' };
  mockEntries = [];
  mockEntry = null;
});

describe('Homebrew list', () => {
  it('offers a button for each kind and opens the new-entry screen', async () => {
    await renderWithTheme(<HomebrewHome />);
    expect(screen.getByText('No homebrew yet')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('New spell'));
    expect(mockPush).toHaveBeenCalledWith('/more/homebrew/spell/new');
    expect(screen.getByLabelText('New item')).toBeTruthy();
    expect(screen.getByLabelText('New monster')).toBeTruthy();
    expect(screen.getByLabelText('New feature')).toBeTruthy();
    expect(screen.getByLabelText('New condition')).toBeTruthy();
  });

  it('lists entries by kind and opens one', async () => {
    mockEntries = [shieldEntry()];
    await renderWithTheme(<HomebrewHome />);
    expect(screen.getByText('Items')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Open Shield +1'));
    expect(mockPush).toHaveBeenCalledWith('/more/homebrew/item/h1');
  });
});

describe('Homebrew editor', () => {
  it('will not save without a name, and says why', async () => {
    await renderWithTheme(<HomebrewScreen />);
    expect(screen.getByLabelText('Save').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByText(/A name is required/)).toBeTruthy();
  });

  it('creates a +1 shield from the form', async () => {
    await renderWithTheme(<HomebrewScreen />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Shield +1');
    await fireEvent.press(screen.getByLabelText('Is armor or a shield'));
    await fireEvent.press(screen.getByLabelText('Shield'));
    await fireEvent.changeText(screen.getByLabelText('Armor class (a shield: 2)'), '2');
    await fireEvent.press(screen.getByLabelText('Add a bonus'));
    expect(screen.getByLabelText('Bonus 1: ac')).toBeTruthy();
    expect(screen.getByLabelText('Save').props.accessibilityState.disabled).toBe(false);
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(mockCreate).toHaveBeenCalledTimes(1);
    const input = mockCreate.mock.calls[0]![0];
    expect(input).toMatchObject({
      kind: 'item',
      name: 'Shield +1',
      data: {
        armor: { category: 'Shield', base: 2, dexBonus: false },
        modifiers: [{ target: 'ac', op: 'add', value: 1 }],
      },
    });
    mockCreate.mock.calls[0]![1].onSuccess();
    expect(mockBack).toHaveBeenCalled();
  });

  it('blocks an unknown bonus target', async () => {
    await renderWithTheme(<HomebrewScreen />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Odd');
    await fireEvent.press(screen.getByLabelText('Add a bonus'));
    await fireEvent.changeText(screen.getByLabelText(/^Bonus 1: what it changes/), 'luck');
    expect(screen.getByText(/Unknown modifier target/)).toBeTruthy();
    expect(screen.getByLabelText('Save').props.accessibilityState.disabled).toBe(true);
  });

  it('edits an existing entry and deletes it after confirming', async () => {
    mockParams = { kind: 'item', id: 'h1' };
    mockEntry = shieldEntry();
    await renderWithTheme(<HomebrewScreen />);
    expect(screen.getByLabelText('Name').props.value).toBe('Shield +1');
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Shield +2');
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'h1', name: 'Shield +2' }),
      expect.anything(),
    );
    await fireEvent.press(screen.getByLabelText('Delete'));
    expect(mockRemove).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText('Tap again to delete'));
    expect(mockRemove).toHaveBeenCalledWith('h1', expect.anything());
  });

  it('creates a spell with components and a description', async () => {
    mockParams = { kind: 'spell', id: 'new' };
    await renderWithTheme(<HomebrewScreen />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Glow');
    expect(screen.getByLabelText('Save').props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(screen.getByLabelText('Description'), 'A soft light.');
    await fireEvent.press(screen.getByLabelText('Component M'));
    await fireEvent.changeText(screen.getByLabelText('Material components'), 'a firefly');
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(mockCreate.mock.calls[0]![0].data).toMatchObject({
      level: 1,
      components: ['V', 'S', 'M'],
      material: 'a firefly',
      desc: 'A soft light.',
    });
  });

  it('adds a monster action', async () => {
    mockParams = { kind: 'monster', id: 'new' };
    await renderWithTheme(<HomebrewScreen />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Mudling');
    await fireEvent.press(screen.getByLabelText('Add an action'));
    await fireEvent.changeText(screen.getByLabelText('Action 1: name'), 'Slam');
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(mockCreate.mock.calls[0]![0].data.actions).toEqual([{ name: 'Slam', desc: '' }]);
  });

  it('shows a message for an unknown kind or a missing entry', async () => {
    mockParams = { kind: 'dragon', id: 'new' };
    await renderWithTheme(<HomebrewScreen />);
    expect(screen.getByText('Homebrew not found')).toBeTruthy();
  });
});

describe('accessibility', () => {
  it('the list and each editor have named controls', async () => {
    mockEntries = [shieldEntry()];
    await renderWithTheme(<HomebrewHome />);
    expectAccessible();
  });

  it.each(['item', 'spell', 'feature', 'monster', 'condition'])('the %s editor', async (kind) => {
    mockParams = { kind, id: 'new' };
    await renderWithTheme(<HomebrewScreen />);
    expectAccessible();
  });

  it('the item editor with every section open', async () => {
    mockParams = { kind: 'item', id: 'h1' };
    mockEntry = shieldEntry();
    await renderWithTheme(<HomebrewScreen />);
    await fireEvent.press(screen.getByLabelText('Is a weapon'));
    await fireEvent.press(screen.getByLabelText('Is a magic item'));
    expectAccessible();
  });
});
