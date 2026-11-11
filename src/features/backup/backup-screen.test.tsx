import '@/i18n';

import { act, fireEvent, screen } from '@testing-library/react-native';

import Backup from '@/app/(tabs)/more/backup';
import { renderWithTheme } from '@/test/render';

import { BackupError, type BackupFile } from './format';

const mockExportAll = jest.fn();
const mockChoose = jest.fn();
const mockRestore = jest.fn();

jest.mock('./use-backup', () => ({
  useBackupActions: () => ({
    exportAll: { mutate: mockExportAll, isPending: false },
    choose: { mutate: mockChoose, isPending: false },
    restore: { mutate: mockRestore, isPending: false },
  }),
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

beforeEach(() => jest.clearAllMocks());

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
    expect(screen.getByText(/3 characters, 2 notes, 1 homebrew, 0 encounters/)).toBeTruthy();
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

  it('cancel closes the preview', async () => {
    await renderWithTheme(<Backup />);
    await fireEvent.press(screen.getByLabelText('Choose a file'));
    await act(async () => mockChoose.mock.calls[0]![1].onSuccess(file()));
    await fireEvent.press(screen.getByLabelText('Cancel'));
    expect(screen.queryByText('Backup found')).toBeNull();
  });
});
