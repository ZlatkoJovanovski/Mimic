import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import type { BackupFile } from '@/features/backup/format';
import type { ImportSummary } from '@/features/backup/import';
import {
  backupErrorMessage,
  useBackupActions,
  useStoredBackups,
} from '@/features/backup/use-backup';
import { useSettings } from '@/stores/settings';
import { useT } from '@/i18n';

const count = (file: BackupFile, table: string) => file.tables[table]?.length ?? 0;

export default function Backup() {
  const t = useT();
  const { exportAll, choose, openStored, restore } = useBackupActions();
  const stored = useStoredBackups();
  const autoBackup = useSettings((s) => s.autoBackup);
  const setAutoBackup = useSettings((s) => s.setAutoBackup);
  const lastAt = useSettings((s) => s.lastAutoBackupAt);
  const [file, setFile] = useState<BackupFile | null>(null);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<ImportSummary | null>(null);

  const reset = () => {
    setFile(null);
    setConfirmReplace(false);
  };

  const pick = () => {
    setError(null);
    setMessage(null);
    setDone(null);
    choose.mutate(undefined, {
      onSuccess: (f) => f && setFile(f),
      onError: (e) => setError(backupErrorMessage(e)),
    });
  };

  const openCopy = (name: string) => {
    setError(null);
    setMessage(null);
    setDone(null);
    openStored.mutate(name, {
      onSuccess: setFile,
      onError: (e) => setError(backupErrorMessage(e)),
    });
  };

  const run = (mode: 'merge' | 'replace') => {
    if (!file) return;
    restore.mutate(
      { file, mode },
      {
        onSuccess: (summary) => {
          setDone(summary);
          reset();
        },
        onError: (e) => {
          setError(backupErrorMessage(e));
          reset();
        },
      },
    );
  };

  return (
    <Screen>
      <Text>{t('backup.intro')}</Text>

      <Card>
        <Text variant="title" accessibilityRole="header">
          {t('backup.exportTitle')}
        </Text>
        <Text variant="label" tone="muted">
          {t('backup.exportHint')}
        </Text>
        <Button
          label={t('backup.export')}
          disabled={exportAll.isPending}
          onPress={() => {
            setError(null);
            setDone(null);
            exportAll.mutate(undefined, {
              onSuccess: () => setMessage(t('backup.exported')),
              onError: (e) => setError(backupErrorMessage(e)),
            });
          }}
        />
      </Card>

      <Card>
        <Text variant="title" accessibilityRole="header">
          {t('backup.importTitle')}
        </Text>
        <Text variant="label" tone="muted">
          {t('backup.importHint')}
        </Text>
        <Button
          label={t('backup.choose')}
          variant="secondary"
          disabled={choose.isPending || restore.isPending}
          onPress={pick}
        />
      </Card>

      <Card>
        <Text variant="title" accessibilityRole="header">
          {t('backup.autoTitle')}
        </Text>
        <Text variant="label" tone="muted">
          {t('backup.autoHint')}
        </Text>
        <Chip
          label={autoBackup ? t('backup.autoOn') : t('backup.autoOff')}
          accessibilityLabel={t('backup.autoToggle')}
          selected={autoBackup}
          onPress={() => setAutoBackup(!autoBackup)}
        />
        <Text variant="label" tone="muted">
          {lastAt
            ? t('backup.lastAuto', { when: new Date(lastAt).toLocaleString() })
            : t('backup.noAuto')}
        </Text>
        {(stored.data ?? []).slice(0, 10).map((b) => (
          <Button
            key={b.name}
            label={t(b.kind === 'auto' ? 'backup.copyAuto' : 'backup.copyPre', {
              when: new Date(b.at).toLocaleString(),
            })}
            accessibilityLabel={t('backup.openCopy', { when: new Date(b.at).toLocaleString() })}
            variant="secondary"
            onPress={() => openCopy(b.name)}
          />
        ))}
      </Card>

      {file ? (
        <Card>
          <View accessibilityLiveRegion="polite" style={{ gap: 4 }}>
            <Text variant="title">{t('backup.found')}</Text>
            <Text>
              {t('backup.contents', {
                date: new Date(file.exportedAt).toLocaleDateString(),
                characters: count(file, 'characters'),
                notes: count(file, 'notes'),
                homebrew: count(file, 'homebrew'),
                encounters: count(file, 'encounters'),
              })}
            </Text>
            <Text variant="label" tone="muted">
              {t(file.scope === 'full' ? 'backup.scopeFull' : 'backup.scopeCharacters')}
            </Text>
          </View>
          <Button
            label={t('backup.merge')}
            accessibilityLabel={t('backup.merge')}
            disabled={restore.isPending}
            onPress={() => run('merge')}
          />
          <Text variant="label" tone="muted">
            {t('backup.mergeHint')}
          </Text>
          {file.scope === 'full' ? (
            <>
              {confirmReplace ? (
                <Text tone="danger" accessibilityLiveRegion="polite">
                  {t('backup.replaceWarning')}
                </Text>
              ) : null}
              <Button
                label={confirmReplace ? t('backup.confirmReplace') : t('backup.replace')}
                variant={confirmReplace ? 'danger' : 'secondary'}
                disabled={restore.isPending}
                onPress={() => (confirmReplace ? run('replace') : setConfirmReplace(true))}
              />
            </>
          ) : null}
          <Button label={t('backup.cancel')} variant="secondary" onPress={reset} />
        </Card>
      ) : null}

      {message ? (
        <Text accessibilityLiveRegion="polite" tone="primary">
          {message}
        </Text>
      ) : null}
      {done ? (
        <Text accessibilityLiveRegion="polite" tone="primary">
          {t('backup.done', {
            inserted: done.inserted,
            updated: done.updated,
            unchanged: done.unchanged,
          })}
        </Text>
      ) : null}
      {error ? (
        <Text accessibilityLiveRegion="polite" tone="danger">
          {error}
        </Text>
      ) : null}
    </Screen>
  );
}
