/** Starts the automatic backups and makes the copy that is taken before database migrations. */
import type { SQLiteDatabase } from 'expo-sqlite';
import { AppState } from 'react-native';

import { getUserDb } from '@/db/user/client';
import { useSettings } from '@/stores/settings';

import { runAutoBackup, runPreMigrationBackup } from './auto';
import { buildBackup, serializeBackup } from './export';
import { countRows } from './format';
import { buildBackupFromSql } from './raw';
import { deviceBackupStore } from './store';

/** One automatic backup if it is due. Failures are logged, never shown: this runs by itself. */
export function autoBackupNow(): void {
  try {
    const { autoBackup, lastAutoBackupAt, setLastAutoBackupAt } = useSettings.getState();
    const now = Date.now();
    const result = runAutoBackup({
      now,
      enabled: autoBackup,
      lastAt: lastAutoBackupAt,
      store: deviceBackupStore,
      build: () => {
        const file = buildBackup(getUserDb());
        return { text: serializeBackup(file), empty: countRows(file) === 0 };
      },
    });
    if (result.ran) setLastAutoBackupAt(now);
    if (__DEV__) console.log('[backup] auto', result);
  } catch (e) {
    console.warn('[backup] automatic backup failed', e);
  }
}

/** Back up when the app starts and every time it goes to the background (at most once a day). */
export function startAutoBackup(): () => void {
  autoBackupNow();
  const sub = AppState.addEventListener('change', (state) => {
    if (state === 'background') autoBackupNow();
  });
  return () => sub.remove();
}

/** Save the user's data to a file before migrations change the tables. Never blocks startup. */
export function preMigrationBackup(
  raw: SQLiteDatabase,
  info: { applied: number; total: number },
): void {
  try {
    const result = runPreMigrationBackup({
      now: Date.now(),
      from: info.applied,
      to: info.total,
      store: deviceBackupStore,
      build: () => {
        const file = buildBackupFromSql((table) => {
          try {
            return raw.getAllSync<Record<string, unknown>>(`SELECT * FROM "${table}"`);
          } catch {
            return null; // the table does not exist in this older version
          }
        });
        return { text: serializeBackup(file), empty: countRows(file) === 0 };
      },
    });
    if (__DEV__) console.log('[backup] pre-migration', result);
  } catch (e) {
    console.warn('[backup] pre-migration backup failed', e);
  }
}
