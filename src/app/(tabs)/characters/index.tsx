import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { ListItem } from '@/components/ui/ListItem';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import {
  useCharacters,
  useCreateCharacter,
  useDeleteCharacter,
} from '@/features/characters/hooks/use-characters';
import { useT } from '@/i18n';
import { refLabel } from '@/lib/ref-label';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

const makeStyles = (t: Theme) => StyleSheet.create({ list: { marginHorizontal: -t.space.lg } });

// Temporary list: proves reads and writes against the user database. The real list, FAB and
// creation wizard arrive in Phase 3.
export default function Characters() {
  const t = useT();
  const styles = useStyles(makeStyles);
  const { data, isPending, error } = useCharacters();
  const create = useCreateCharacter();
  const remove = useDeleteCharacter();

  const addTestCharacter = () =>
    create.mutate({
      name: `Test Hero ${(data?.length ?? 0) + 1}`,
      raceRef: 'srd:human',
      classes: [{ classRef: 'srd:fighter', level: 1 }],
      hpCurrent: 12,
    });

  if (error)
    return (
      <Screen>
        <Text tone="danger">{error.message}</Text>
      </Screen>
    );

  return (
    <Screen>
      {isPending ? null : data.length === 0 ? (
        <EmptyState title={t('characters.emptyTitle')} message={t('characters.emptyMessage')} />
      ) : (
        <View style={styles.list}>
          {data.map((c) => (
            <ListItem
              key={c.id}
              title={c.name}
              subtitle={`${refLabel(c.raceRef)} ${c.classes.map((k) => `${refLabel(k.classRef)} ${k.level}`).join(' / ')} · ${t('characters.hp', { hp: c.hpCurrent })}`}
              right={
                __DEV__ ? (
                  <IconButton
                    icon={{ ios: 'trash', android: 'delete' }}
                    accessibilityLabel={t('characters.delete', { name: c.name })}
                    onPress={() => remove.mutate(c.id)}
                  />
                ) : undefined
              }
            />
          ))}
        </View>
      )}
      {__DEV__ ? <Button label={t('characters.addTest')} onPress={addTestCharacter} /> : null}
    </Screen>
  );
}
