import { useMutation, useQueryClient } from '@tanstack/react-query';

import { getUserDb } from '@/db/user/client';

import { backupFileName, buildBackup, serializeBackup } from './export';
import { pickBackupText, shareBackupFile } from './files';
import { BackupError, type BackupFile } from './format';
import { importBackup, parseBackup, type ImportMode, type ImportSummary } from './import';

/** A message to show for any failure; unexpected errors get a generic one. */
export const backupErrorMessage = (e: unknown): string =>
  e instanceof BackupError ? e.message : 'Something went wrong. Nothing was changed.';

export function useBackupActions() {
  const client = useQueryClient();

  const exportAll = useMutation({
    mutationFn: async () => {
      const file = buildBackup(getUserDb());
      await shareBackupFile(serializeBackup(file), backupFileName(new Date()));
    },
  });

  const exportCharacter = useMutation({
    mutationFn: async (c: { id: string; name: string }) => {
      const file = buildBackup(getUserDb(), { characterIds: [c.id] });
      await shareBackupFile(serializeBackup(file), backupFileName(new Date(), c.name));
    },
  });

  /** Choose and read a file. Resolves to null when the user cancels. */
  const choose = useMutation<BackupFile | null>({
    mutationFn: async () => {
      const text = await pickBackupText();
      return text === null ? null : parseBackup(text);
    },
  });

  const restore = useMutation<ImportSummary, Error, { file: BackupFile; mode: ImportMode }>({
    mutationFn: async ({ file, mode }) => importBackup(getUserDb(), file, mode),
    // Everything on screen may have changed.
    onSuccess: () => client.invalidateQueries(),
  });

  return { exportAll, exportCharacter, choose, restore };
}
