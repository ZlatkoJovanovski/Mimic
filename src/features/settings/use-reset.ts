import { useMutation, useQueryClient } from '@tanstack/react-query';

import { getUserDb } from '@/db/user/client';
import { resetUserData, wipeStoredBackups } from '@/features/backup/reset';
import { deviceBackupStore } from '@/features/backup/store';
import { useCreationDraft } from '@/stores/creation-draft';
import { useDiceTray } from '@/stores/dice-tray';
import { useSettings } from '@/stores/settings';

/** Delete all user data and the app's own backup copies, and forget session state. */
export function useResetAll() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      resetUserData(getUserDb());
      wipeStoredBackups(deviceBackupStore);
      useCreationDraft.getState().reset();
      useDiceTray.setState({ last: null, expression: '' });
      useSettings.getState().setLastAutoBackupAt(null);
    },
    onSuccess: () => client.resetQueries(),
  });
}
