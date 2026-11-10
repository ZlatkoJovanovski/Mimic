import { Stack, useLocalSearchParams } from 'expo-router';

import { Placeholder } from '@/components/Placeholder';
import {
  EquipmentList,
  MagicItemList,
  MonsterList,
  SimpleKindList,
  SpellList,
} from '@/features/compendium/components/Lists';
import { isCompendiumKind } from '@/features/compendium/kinds';
import { useT } from '@/i18n';

export default function KindListScreen() {
  const t = useT();
  const { kind } = useLocalSearchParams<{ kind: string }>();
  if (!kind || !isCompendiumKind(kind)) return <Placeholder />;

  const title = t(`compendium.kinds.${kind}`);
  const body = (() => {
    switch (kind) {
      case 'spells':
        return <SpellList />;
      case 'monsters':
        return <MonsterList />;
      case 'equipment':
        return <EquipmentList />;
      case 'magic-items':
        return <MagicItemList />;
      default:
        return <SimpleKindList kind={kind} />;
    }
  })();

  return (
    <>
      <Stack.Screen options={{ title }} />
      {body}
    </>
  );
}
