import '@/i18n';

import { act, fireEvent, screen } from '@testing-library/react-native';

import Backup from '@/app/(tabs)/more/backup';
import { expectAccessible } from '@/test/a11y';
import { renderWithTheme } from '@/test/render';

import { BackupError, type BackupFile } from './format';

const mockMem = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItemSync: (k: string) => mockMem.get(k) ?? null,
    setItemSync: (k: string, v: string) => void mockMem.set(k, v),
    removeItemSync: (k: string) => mockMem.delete(k),
  },
}));

const mockExportAll = jest.fn();
const mockChoose = jest.fn();
const mockRestore = jest.fn();
const mockOpenStored = jest.fn();
let mockStored: { name: string; kind: 'auto' | 'pre-migration'; at: number }[] = [];

jest.mock('./use-backup', () => ({
  useBackupActions: () => ({
    exportAll: { mutate: mockExportAll, isPending: false },
    choose: { mutate: mockChoose, isPending: false },
    openStored: { mutate: mockOpenStored, isPending: false },
    restore: { mutate: mockRestore, isPending: false },
  }),
  useStoredBackups: () => ({ data: mockStored }),
  backupErrorMessage: (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.'),
}));

const file = (scope: 'full' | 'characters' = 'full'): BackupFile => ({
  app: 'mimic',
  formatVersion: 1,
  exportedAt: Date.UTC(2026, 2, 14, 12),
  scope,
  tables: {
    characters: [{}, {}, {}],
    notes: [{}, {}],
    homebrew: [{}],
    encounters: [],
  },
});

beforeEach(() => {
  jest.clearAllMocks();
  mockStored = [];
});

describe('Backup screen', () => {
  it('exports and says it is ready', async () => {
    await renderWithTheme(<Backup />);
    await fireEvent.press(screen.getByLabelText('Export backup'));
    expect(mockExportAll).toHaveBeenCalled();
    await act(async () => mockExportAll.mock.calls[0]![1].onSuccess());
    expect(screen.getByText('Backup ready.')).toBeTruthy();
  });

  it('shows a readable error when the file is damaged, and no restore options', async () => {
    await renderWithTheme(<Backup />);
    await fireEvent.press(screen.getByLabelText('Choose a file'));
    await act(async () =>
      mockChoose.mock.calls[0]![1].onError(
        new BackupError('invalid', 'The backup is damaged: characters, row 1 has no "name".'),
      ),
    );
    expect(screen.getByText(/The backup is damaged: characters, row 1 has no "name"/)).toBeTruthy();
    expect(screen.queryByLabelText('Merge into this device')).toBeNull();
  });

  it('shows a newer-version message', async () => {
    await renderWithTheme(<Backup />);
    await fireEvent.press(screen.getByLabelText('Choose a file'));
    await act(async () =>
      mockChoose.mock.calls[0]![1].onError(
        new BackupError(
          'newer-version',
          'This backup was made by a newer version of Mimic. Update the app to restore it.',
        ),
      ),
    );
    expect(screen.getByText(/newer version of Mimic/)).toBeTruthy();
  });

  it('does nothing when the user cancels the file picker', async () => {
    await renderWithTheme(<Backup />);
    await fireEvent.press(screen.getByLabelText('Choose a file'));
    await act(async () => mockChoose.mock.calls[0]![1].onSuccess(null));
    expect(screen.queryByText('Backup found')).toBeNull();
  });

  it('describes the file and merges', async () => {
    await renderWithTheme(<Backup />);
    await fireEvent.press(screen.getByLabelText('Choose a file'));
    await act(async () => mockChoose.mock.calls[0]![1].onSuccess(file()));
    expect(screen.getByText(/Characters: 3, notes: 2, homebrew: 1, encounters: 0/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Merge into this device'));
    expect(mockRestore).toHaveBeenCalledWith({ file: file(), mode: 'merge' }, expect.anything());
    await act(async () =>
      mockRestore.mock.calls[0]![1].onSuccess({
        inserted: 5,
        updated: 2,
        unchanged: 9,
        byTable: {},
      }),
    );
    expect(screen.getByText('Done: 5 added, 2 updated, 9 already up to date.')).toBeTruthy();
    expect(screen.queryByText('Backup found')).toBeNull();
  });

  it('asks twice before replacing everything', async () => {
    await renderWithTheme(<Backup />);
    await fireEvent.press(screen.getByLabelText('Choose a file'));
    await act(async () => mockChoose.mock.calls[0]![1].onSuccess(file()));
    await fireEvent.press(screen.getByLabelText('Replace everything on this device'));
    expect(mockRestore).not.toHaveBeenCalled();
    expect(screen.getByText(/deletes everything on this device/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Tap again to replace everything'));
    expect(mockRestore).toHaveBeenCalledWith({ file: file(), mode: 'replace' }, expect.anything());
  });

  it('a character export can only be merged', async () => {
    await renderWithTheme(<Backup />);
    await fireEvent.press(screen.getByLabelText('Choose a file'));
    await act(async () => mockChoose.mock.calls[0]![1].onSuccess(file('characters')));
    expect(screen.getByText(/can only be merged/)).toBeTruthy();
    expect(screen.queryByLabelText('Replace everything on this device')).toBeNull();
    expect(screen.getByLabelText('Merge into this device')).toBeTruthy();
  });

  it('shows the reason when restoring fails and keeps the data untouched', async () => {
    await renderWithTheme(<Backup />);
    await fireEvent.press(screen.getByLabelText('Choose a file'));
    await act(async () => mockChoose.mock.calls[0]![1].onSuccess(file()));
    await fireEvent.press(screen.getByLabelText('Merge into this device'));
    await act(async () =>
      mockRestore.mock.calls[0]![1].onError(
        new BackupError(
          'import-failed',
          'The backup could not be restored, so nothing was changed.',
        ),
      ),
    );
    expect(screen.getByText(/nothing was changed/)).toBeTruthy();
  });

  it('lists the automatic copies and opens one for restoring', async () => {
    mockStored = [
      { name: 'auto-2026-03-14T10-00-00-000Z.json', kind: 'auto', at: Date.UTC(2026, 2, 14, 10) },
      {
        name: 'pre-migration-v1-to-v2-2026-03-01T10-00-00-000Z.json',
        kind: 'pre-migration',
        at: Date.UTC(2026, 2, 1, 10),
      },
    ];
    await renderWithTheme(<Backup />);
    expect(screen.getAllByLabelText(/^Open the copy from/)).toHaveLength(2);
    expect(screen.getByText(/^Daily copy/)).toBeTruthy();
    expect(screen.getByText(/^Before update/)).toBeTruthy();
    await fireEvent.press(screen.getAllByLabelText(/^Open the copy from/)[0]!);
    expect(mockOpenStored).toHaveBeenCalledWith(
      'auto-2026-03-14T10-00-00-000Z.json',
      expect.anything(),
    );
    await act(async () => mockOpenStored.mock.calls[0]![1].onSuccess(file()));
    expect(screen.getByText('Backup found')).toBeTruthy();
  });

  it('turns automatic backups on and off', async () => {
    await renderWithTheme(<Backup />);
    expect(screen.getByLabelText('Automatic backups').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByLabelText('Automatic backups'));
    expect(screen.getByLabelText('Automatic backups').props.accessibilityState.selected).toBe(
      false,
    );
    expect(screen.getByText('No automatic backup yet.')).toBeTruthy();
  });

  it('cancel closes the preview', async () => {
    await renderWithTheme(<Backup />);
    await fireEvent.press(screen.getByLabelText('Choose a file'));
    await act(async () => mockChoose.mock.calls[0]![1].onSuccess(file()));
    await fireEvent.press(screen.getByLabelText('Cancel'));
    expect(screen.queryByText('Backup found')).toBeNull();
  });
});

describe('accessibility', () => {
  it('every control has a name and a role, also with a preview open', async () => {
    mockStored = [
      { name: 'auto-2026-03-14T10-00-00-000Z.json', kind: 'auto', at: Date.UTC(2026, 2, 14, 10) },
    ];
    await renderWithTheme(<Backup />);
    expectAccessible();
    await fireEvent.press(screen.getByLabelText('Choose a file'));
    await act(async () => mockChoose.mock.calls[0]![1].onSuccess(file()));
    expectAccessible();
  });
});
