import '@/i18n';

import { act, fireEvent, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

import Characters from '@/app/(tabs)/characters';
import { Snackbar } from '@/components/ui/Snackbar';
import { expectAccessible } from '@/test/a11y';
import { renderWithTheme } from '@/test/render';

import { hpFraction } from './components/CharacterCard';
import type { CharacterCardData } from './hooks/use-character-cards';

const mockPush = jest.fn();
const mockCards = jest.fn();
const mockDelete = jest.fn();
const mockRestore = jest.fn();
const mockDuplicate = jest.fn();
const mockCreate = jest.fn();

jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
const mockExport = jest.fn();
jest.mock('@/features/backup/use-backup', () => ({
  useBackupActions: () => ({ exportCharacter: { mutate: mockExport } }),
  backupErrorMessage: () => 'failed',
}));
jest.mock('./hooks/use-character-cards', () => ({ useCharacterCards: () => mockCards() }));
jest.mock('./hooks/use-characters', () => ({
  useDeleteCharacter: () => ({ mutate: mockDelete }),
  useRestoreCharacter: () => ({ mutate: mockRestore }),
  useDuplicateCharacter: () => ({ mutate: mockDuplicate }),
  useCreateCharacter: () => ({ mutate: mockCreate }),
}));

const elara: CharacterCardData = {
  id: 'c1',
  name: 'Elara',
  subtitle: 'High Elf Wizard 3',
  hpCurrent: 9,
  hpMax: 18,
  hpTemp: 0,
  totalLevel: 3,
  armorClass: 16,
  initiative: 1,
};

beforeEach(() => {
  jest.clearAllMocks();
  mockCards.mockReturnValue({ data: [elara], isPending: false, error: null });
  // Run mutation callbacks immediately so the snackbar appears.
  mockDelete.mockImplementation((_id: string, opts?: { onSuccess?: () => void }) =>
    opts?.onSuccess?.(),
  );
  mockDuplicate.mockImplementation((_id: string, opts?: { onSuccess?: () => void }) =>
    opts?.onSuccess?.(),
  );
});

describe('hpFraction', () => {
  it('clamps and handles a missing maximum', () => {
    expect(hpFraction(9, 18)).toBe(0.5);
    expect(hpFraction(30, 18)).toBe(1);
    expect(hpFraction(-3, 18)).toBe(0);
    expect(hpFraction(5, 0)).toBe(0);
  });
});

describe('Characters list', () => {
  it('shows name, race and class summary, and an HP bar', async () => {
    await renderWithTheme(<Characters />);
    expect(screen.getByText('Elara')).toBeTruthy();
    expect(screen.getByText('High Elf Wizard 3')).toBeTruthy();
    expect(screen.getByText('9 / 18 HP')).toBeTruthy();
    const fill = screen.getByTestId('hp-fill', { includeHiddenElements: true });
    expect(JSON.stringify(fill.props.style)).toContain('50%');
  });

  it('opens the sheet when a card is tapped', async () => {
    await renderWithTheme(<Characters />);
    await fireEvent.press(screen.getByLabelText('Elara, High Elf Wizard 3, 9 / 18 HP'));
    expect(mockPush).toHaveBeenCalledWith('/characters/c1');
  });

  it('shows an empty state with a call to action', async () => {
    mockCards.mockReturnValue({ data: [], isPending: false, error: null });
    await renderWithTheme(<Characters />);
    expect(screen.getByText('No characters yet')).toBeTruthy();
    // Both the empty state button and the floating button start character creation.
    await fireEvent.press(screen.getAllByLabelText('Create character')[0]!);
    expect(mockPush).toHaveBeenCalledWith('/characters/new');
  });

  it('shows an error message when loading fails', async () => {
    mockCards.mockReturnValue({ data: undefined, isPending: false, error: new Error('db closed') });
    await renderWithTheme(<Characters />);
    expect(screen.getByText('Could not load characters')).toBeTruthy();
    expect(screen.getByText('db closed')).toBeTruthy();
  });

  it('long press opens a menu with duplicate, export and delete', async () => {
    await renderWithTheme(<Characters />);
    await fireEvent(screen.getByLabelText('Elara, High Elf Wizard 3, 9 / 18 HP'), 'longPress');
    expect(screen.getByLabelText('Duplicate')).toBeTruthy();
    expect(screen.getByLabelText('Export')).toBeTruthy();
    expect(screen.getByLabelText('Delete')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Duplicate'));
    expect(mockDuplicate).toHaveBeenCalledWith('c1', expect.anything());
    expect(screen.getByText('Character duplicated')).toBeTruthy();
  });

  it('export shares the character and confirms', async () => {
    await renderWithTheme(<Characters />);
    await fireEvent(screen.getByLabelText('Elara, High Elf Wizard 3, 9 / 18 HP'), 'longPress');
    await fireEvent.press(screen.getByLabelText('Export'));
    expect(mockExport).toHaveBeenCalledWith({ id: 'c1', name: 'Elara' }, expect.anything());
    await act(async () => mockExport.mock.calls[0][1].onSuccess());
    expect(screen.getByText('Character exported.')).toBeTruthy();
  });

  it('export shows the reason when it fails', async () => {
    await renderWithTheme(<Characters />);
    await fireEvent(screen.getByLabelText('Elara, High Elf Wizard 3, 9 / 18 HP'), 'longPress');
    await fireEvent.press(screen.getByLabelText('Export'));
    await act(async () => mockExport.mock.calls[0][1].onError(new Error('x')));
    expect(screen.getByText('failed')).toBeTruthy();
  });

  it('delete asks for confirmation, soft-deletes, and offers undo', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderWithTheme(<Characters />);
    await fireEvent(screen.getByLabelText('Elara, High Elf Wizard 3, 9 / 18 HP'), 'longPress');
    await fireEvent.press(screen.getByLabelText('Delete'));

    // Nothing is deleted until the user confirms.
    expect(alert).toHaveBeenCalledTimes(1);
    expect(mockDelete).not.toHaveBeenCalled();
    const buttons = alert.mock.calls[0]![2]!;
    expect(buttons.map((b) => b.text)).toEqual(['Cancel', 'Delete']);

    await act(async () => buttons.find((b) => b.style === 'destructive')!.onPress!());
    expect(mockDelete).toHaveBeenCalledWith('c1', expect.anything());
    expect(screen.getByText('Elara deleted')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Undo'));
    expect(mockRestore).toHaveBeenCalledWith('c1');
    alert.mockRestore();
  });

  it('cancelling the confirmation deletes nothing', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderWithTheme(<Characters />);
    await fireEvent(screen.getByLabelText('Elara, High Elf Wizard 3, 9 / 18 HP'), 'longPress');
    await fireEvent.press(screen.getByLabelText('Delete'));
    const cancel = alert.mock.calls[0]![2]!.find((b) => b.style === 'cancel')!;
    expect(cancel.onPress).toBeUndefined();
    expect(mockDelete).not.toHaveBeenCalled();
    alert.mockRestore();
  });
});

describe('Snackbar', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('calls onDismiss after five seconds', async () => {
    const onDismiss = jest.fn();
    await renderWithTheme(<Snackbar message="Hello" onDismiss={onDismiss} />);
    expect(onDismiss).not.toHaveBeenCalled();
    await act(async () => jest.advanceTimersByTime(4900));
    expect(onDismiss).not.toHaveBeenCalled();
    await act(async () => jest.advanceTimersByTime(200));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('renders nothing without a message and runs the action once', async () => {
    const { rerender } = await renderWithTheme(<Snackbar message={null} onDismiss={() => {}} />);
    expect(screen.queryByRole('alert')).toBeNull();
    const onAction = jest.fn();
    const onDismiss = jest.fn();
    await rerender(
      <Snackbar message="Deleted" actionLabel="Undo" onAction={onAction} onDismiss={onDismiss} />,
    );
    await fireEvent.press(screen.getByLabelText('Undo'));
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});

describe('accessibility', () => {
  it('the card menu is reachable with a screen reader action, not only by long press', async () => {
    await renderWithTheme(<Characters />);
    const card = screen.getByLabelText('Elara, High Elf Wizard 3, 9 / 18 HP');
    expect(card.props.accessibilityActions).toEqual([
      { name: 'menu', label: 'More actions: duplicate, export, delete' },
    ]);
    await fireEvent(card, 'accessibilityAction', { nativeEvent: { actionName: 'menu' } });
    expect(screen.getByLabelText('Duplicate')).toBeTruthy();
  });

  it('the list and its menu have named controls', async () => {
    await renderWithTheme(<Characters />);
    expectAccessible();
    await fireEvent(screen.getByLabelText('Elara, High Elf Wizard 3, 9 / 18 HP'), 'longPress');
    expectAccessible();
  });
});
