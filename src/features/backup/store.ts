/** The real backup folder on the device: <app documents>/backups. */
import { Directory, File, Paths } from 'expo-file-system';

import type { BackupStore } from './auto';

const folder = () => {
  const dir = new Directory(Paths.document, 'backups');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
};

export const deviceBackupStore: BackupStore = {
  list: () =>
    folder()
      .list()
      .flatMap((entry) => (entry instanceof File ? [entry.name] : [])),
  write: (name, text) => {
    const file = new File(folder(), name);
    file.create({ overwrite: true });
    file.write(text);
  },
  read: (name) => new File(folder(), name).textSync(),
  remove: (name) => {
    new File(folder(), name).delete();
  },
};
