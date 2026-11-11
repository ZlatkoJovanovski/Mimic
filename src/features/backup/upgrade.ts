import {
  BACKUP_APP,
  BACKUP_FORMAT_VERSION,
  BackupError,
  envelopeSchema,
  type BackupFile,
} from './format';

/**
 * Steps that bring a file written by an older version up to the next one:
 * `MIGRATIONS[n]` turns a version n file into a version n + 1 file. Empty while there is only one version.
 */
export const MIGRATIONS: Record<number, (file: BackupFile) => BackupFile> = {};

/** Read the raw JSON value of a backup and return it in the current format. */
export function upgradeBackup(raw: unknown): BackupFile {
  const loose = raw as { app?: unknown; formatVersion?: unknown } | null;
  if (typeof loose !== 'object' || loose === null || loose.app !== BACKUP_APP) {
    throw new BackupError('not-backup', 'This is not a Mimic backup file.');
  }
  const version = loose.formatVersion;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    throw new BackupError('invalid', 'The backup has no valid version number.');
  }
  if (version > BACKUP_FORMAT_VERSION) {
    throw new BackupError(
      'newer-version',
      'This backup was made by a newer version of Mimic. Update the app to restore it.',
    );
  }

  const parsed = envelopeSchema.safeParse(raw);
  if (!parsed.success) {
    throw new BackupError('invalid', 'The backup is damaged and cannot be read.');
  }
  let file: BackupFile = parsed.data as BackupFile;
  for (let v = file.formatVersion; v < BACKUP_FORMAT_VERSION; v++) {
    const step = MIGRATIONS[v];
    if (!step) throw new BackupError('invalid', `No way to read backup version ${v}.`);
    file = { ...step(file), formatVersion: v + 1 };
  }
  return file;
}
