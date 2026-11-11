import { useRouter, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SymbolView } from 'expo-symbols';

import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Sheet } from '@/components/ui/Sheet';
import { ListSkeleton } from '@/components/ui/Skeleton';
import { Snackbar } from '@/components/ui/Snackbar';
import { backupErrorMessage, useBackupActions } from '@/features/backup/use-backup';
import { CharacterCard } from '@/features/characters/components/CharacterCard';
import { useCharacterCards } from '@/features/characters/hooks/use-character-cards';
import {
  useCreateCharacter,
  useDeleteCharacter,
  useDuplicateCharacter,
  useRestoreCharacter,
} from '@/features/characters/hooks/use-characters';
import { useT } from '@/i18n';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';
import { useTheme } from '@/theme/use-theme';

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.surface },
    list: { padding: t.space.lg, gap: t.space.md, paddingBottom: 96 },
    fab: {
      position: 'absolute',
      right: t.space.lg,
      bottom: t.space.xl,
      width: 56,
      height: 56,
      borderRadius: 28,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.colors.primary,
      elevation: 4,
    },
    menu: { gap: t.space.md },
  });

interface Snack {
  message: string;
  undoId?: string;
}

export default function Characters() {
  const t = useT();
  const theme = useTheme();
  const router = useRouter();
  const styles = useStyles(makeStyles);
  const { data, isPending, error } = useCharacterCards();

  const duplicate = useDuplicateCharacter();
  const remove = useDeleteCharacter();
  const restore = useRestoreCharacter();
  const create = useCreateCharacter();
  const { exportCharacter } = useBackupActions();

  const [menuFor, setMenuFor] = useState<{ id: string; name: string } | null>(null);
  const [snack, setSnack] = useState<Snack | null>(null);
  const dismissSnack = useCallback(() => setSnack(null), []);

  const newCharacter = () => router.push('/characters/new' as Href);

  const confirmDelete = (target: { id: string; name: string }) => {
    setMenuFor(null);
    Alert.alert(t('characters.deleteTitle', { name: target.name }), t('characters.deleteMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('characters.deleteConfirm'),
        style: 'destructive',
        onPress: () =>
          remove.mutate(target.id, {
            onSuccess: () =>
              setSnack({
                message: t('characters.deleted', { name: target.name }),
                undoId: target.id,
              }),
          }),
      },
    ]);
  };

  if (error) {
    return (
      <SafeAreaView style={styles.safe} edges={['left', 'right']}>
        <EmptyState title={t('characters.errorTitle')} message={error.message} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['left', 'right']}>
      <FlatList
        data={data ?? []}
        keyExtractor={(c) => c.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <CharacterCard
            data={item}
            onPress={() => router.push(`/characters/${item.id}` as Href)}
            onLongPress={() => setMenuFor({ id: item.id, name: item.name })}
          />
        )}
        ListEmptyComponent={
          isPending ? (
            <ListSkeleton />
          ) : (
            <EmptyState
              icon={{ ios: 'person.3.fill', android: 'group' }}
              title={t('characters.emptyTitle')}
              message={t('characters.emptyMessage')}
              actionLabel={t('characters.create')}
              onAction={newCharacter}
            />
          )
        }
        ListFooterComponent={
          __DEV__ ? (
            <Button
              variant="secondary"
              label={t('characters.addTest')}
              onPress={() =>
                create.mutate({
                  name: `Test Hero ${(data?.length ?? 0) + 1}`,
                  raceRef: 'srd:human',
                  classes: [{ classRef: 'srd:fighter', level: 1 }],
                  hpCurrent: 11,
                })
              }
            />
          ) : undefined
        }
      />

      <Pressable
        accessibilityRole="button"
        testID="create-character"
        accessibilityLabel={t('characters.create')}
        onPress={newCharacter}
        style={styles.fab}
      >
        <SymbolView
          name={{ ios: 'plus', android: 'add' }}
          size={28}
          tintColor={theme.colors.onPrimary}
        />
      </Pressable>

      <Sheet
        visible={menuFor !== null}
        title={menuFor?.name ?? ''}
        onClose={() => setMenuFor(null)}
      >
        <View style={styles.menu}>
          <Button
            variant="secondary"
            label={t('characters.duplicate')}
            onPress={() => {
              const id = menuFor?.id;
              setMenuFor(null);
              if (id)
                duplicate.mutate(id, {
                  onSuccess: () => setSnack({ message: t('characters.duplicated') }),
                });
            }}
          />
          <Button
            variant="secondary"
            label={t('characters.export')}
            onPress={() => {
              const target = menuFor;
              setMenuFor(null);
              if (target)
                exportCharacter.mutate(target, {
                  onSuccess: () => setSnack({ message: t('characters.exported') }),
                  onError: (e) => setSnack({ message: backupErrorMessage(e) }),
                });
            }}
          />
          <Button
            variant="danger"
            label={t('characters.delete')}
            onPress={() => menuFor && confirmDelete(menuFor)}
          />
        </View>
      </Sheet>

      <Snackbar
        message={snack?.message ?? null}
        actionLabel={snack?.undoId ? t('characters.undo') : undefined}
        onAction={snack?.undoId ? () => restore.mutate(snack.undoId!) : undefined}
        onDismiss={dismissSnack}
      />
    </SafeAreaView>
  );
}
