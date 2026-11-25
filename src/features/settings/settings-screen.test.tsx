import { i18n } from '@/i18n';

import { act, fireEvent, screen } from '@testing-library/react-native';

import Settings from '@/app/(tabs)/more/settings';
import { settingsDefaults, useSettings } from '@/stores/settings';
import { expectAccessible } from '@/test/a11y';
import { renderWithTheme } from '@/test/render';

const mockReplace = jest.fn();
const mockPush = jest.fn();
const mockExport = jest.fn();
const mockReset = jest.fn();

const mockMem = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItemSync: (k: string) => mockMem.get(k) ?? null,
    setItemSync: (k: string, v: string) => void mockMem.set(k, v),
    removeItemSync: (k: string) => mockMem.delete(k),
  },
}));
jest.mock('expo-router', () => ({ useRouter: () => ({ replace: mockReplace, push: mockPush }) }));
jest.mock('@/features/backup/use-backup', () => ({
  useBackupActions: () => ({ exportAll: { mutate: mockExport, isPending: false } }),
  backupErrorMessage: (e: unknown) => (e instanceof Error ? e.message : 'failed'),
}));
jest.mock('./use-reset', () => ({
  useResetAll: () => ({ mutate: mockReset, isPending: false }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  useSettings.setState({ ...settingsDefaults });
});

describe('Settings screen', () => {
  it('switches the dice animation and shake to roll', async () => {
    await renderWithTheme(<Settings />);
    expect(useSettings.getState()).toMatchObject({ diceAnimation: true, shakeToRoll: true });
    await act(async () => fireEvent.press(screen.getByLabelText('Dice animation')));
    await act(async () => fireEvent.press(screen.getByLabelText('Shake to roll')));
    expect(useSettings.getState()).toMatchObject({ diceAnimation: false, shakeToRoll: false });
  });

  it('changes the colour scheme', async () => {
    await renderWithTheme(<Settings />);
    expect(useSettings.getState().palette).toBe('crimson');
    await act(async () => fireEvent.press(screen.getByTestId('palette-forest')));
    expect(useSettings.getState().palette).toBe('forest');
    expect(screen.getByRole('radio', { name: 'Forest' }).props.accessibilityState.selected).toBe(
      true,
    );
  });

  it('changes the theme', async () => {
    await renderWithTheme(<Settings />);
    await fireEvent.press(screen.getByLabelText('Dark'));
    expect(useSettings.getState().colorScheme).toBe('dark');
    await fireEvent.press(screen.getByLabelText('Match phone'));
    expect(useSettings.getState().colorScheme).toBe('system');
  });

  it('changes the carrying rule and explains it', async () => {
    await renderWithTheme(<Settings />);
    expect(screen.getByText(/You cannot carry more than 15 × Strength/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Variant'));
    expect(useSettings.getState().encumbranceVariant).toBe('variant');
    expect(screen.getByText(/Encumbered above 5 × Strength/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Off'));
    expect(useSettings.getState().encumbranceVariant).toBe('off');
  });

  it('toggles coin weight, the hit point method and dice vibration', async () => {
    await renderWithTheme(<Settings />);
    await fireEvent.press(screen.getByLabelText('Coin weight'));
    expect(useSettings.getState().coinWeight).toBe(true);
    await fireEvent.press(screen.getByLabelText('Roll'));
    expect(useSettings.getState().hpMethod).toBe('roll');
    await fireEvent.press(screen.getByLabelText('Choose'));
    expect(useSettings.getState().hpMethod).toBe('manual');
    expect(screen.getByLabelText('Vibration on dice rolls').props.accessibilityState.selected).toBe(
      true,
    );
    await fireEvent.press(screen.getByLabelText('Vibration on dice rolls'));
    expect(useSettings.getState().diceHaptics).toBe(false);
  });

  it('switches the language and the screen follows', async () => {
    await renderWithTheme(<Settings />);
    expect(screen.getByText('Language')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Македонски'));
    expect(useSettings.getState().language).toBe('mk');
    expect(i18n.language).toBe('mk');
    expect(await screen.findByText('Јазик')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('English'));
    expect(useSettings.getState().language).toBe('en');
    expect(await screen.findByText('Language')).toBeTruthy();
  });

  it('opens the backup screen', async () => {
    await renderWithTheme(<Settings />);
    await fireEvent.press(screen.getByLabelText('Backup and restore'));
    expect(mockPush).toHaveBeenCalledWith('/more/backup');
  });
});

describe('Reset all data', () => {
  const open = async () => {
    await renderWithTheme(<Settings />);
    await fireEvent.press(screen.getByLabelText('Reset all data…'));
  };

  it('needs a warning step and a second confirmation before deleting', async () => {
    await open();
    expect(screen.getByText(/This cannot be undone/)).toBeTruthy();
    expect(screen.queryByLabelText('Tap again to delete everything')).toBeNull();
    expect(mockReset).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText('I have a backup, continue'));
    expect(mockReset).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText('Tap again to delete everything'));
    expect(mockReset).toHaveBeenCalledTimes(1);
    await act(async () => mockReset.mock.calls[0]![1].onSuccess());
    expect(mockReplace).toHaveBeenCalledWith('/characters');
  });

  it('offers to export first', async () => {
    await open();
    await fireEvent.press(screen.getByLabelText('Export a backup first'));
    expect(mockExport).toHaveBeenCalled();
    await act(async () => mockExport.mock.calls[0]![1].onSuccess());
    expect(screen.getByText('Backup ready. Save it before you continue.')).toBeTruthy();
    await act(async () =>
      mockExport.mock.calls[0]![1].onError(new Error('Sharing is not available.')),
    );
    expect(screen.getByText('Sharing is not available.')).toBeTruthy();
  });

  it('cancel goes back and deletes nothing', async () => {
    await open();
    await fireEvent.press(screen.getByLabelText('I have a backup, continue'));
    await fireEvent.press(screen.getByLabelText('Cancel'));
    expect(screen.getByLabelText('Reset all data…')).toBeTruthy();
    expect(screen.queryByLabelText('Tap again to delete everything')).toBeNull();
    expect(mockReset).not.toHaveBeenCalled();
  });

  it('shows a message when the reset fails', async () => {
    await open();
    await fireEvent.press(screen.getByLabelText('I have a backup, continue'));
    await fireEvent.press(screen.getByLabelText('Tap again to delete everything'));
    await act(async () => mockReset.mock.calls[0]![1].onError(new Error('x')));
    expect(screen.getByText('Could not reset. Nothing was changed.')).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
  });
});

describe('accessibility', () => {
  it('every control has a name and a role', async () => {
    await renderWithTheme(<Settings />);
    expectAccessible();
    await fireEvent.press(screen.getByLabelText('Reset all data…'));
    expectAccessible();
  });
});
