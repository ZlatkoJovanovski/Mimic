import { Stack, useLocalSearchParams } from 'expo-router';

import { Placeholder } from '@/components/Placeholder';
import { EmptyState } from '@/components/ui/EmptyState';
import { Screen } from '@/components/ui/Screen';
import { ScreenSkeleton } from '@/components/ui/Skeleton';
import { ClassDetail, RaceDetail } from '@/features/compendium/components/ClassDetail';
import { EquipmentDetail, MagicItemDetail } from '@/features/compendium/components/ItemDetail';
import { MonsterStatBlock } from '@/features/compendium/components/MonsterStatBlock';
import { RuleDetail } from '@/features/compendium/components/RuleDetail';
import { SpellDetail } from '@/features/compendium/components/SpellDetail';
import { useEntity } from '@/features/compendium/hooks/use-entities';
import { isCompendiumKind } from '@/features/compendium/kinds';
import { useT } from '@/i18n';
import { refLabel } from '@/lib/ref-label';

export default function EntityScreen() {
  const params = useLocalSearchParams<{ kind: string; ref: string }>();
  if (!params.kind || !isCompendiumKind(params.kind) || !params.ref) return <Placeholder />;
  return <Entity kind={params.kind} refId={decodeURIComponent(params.ref)} />;
}

function Entity({ kind, refId }: { kind: Parameters<typeof useEntity>[0]; refId: string }) {
  const t = useT();
  const { data, isPending } = useEntity(kind, refId);
  if (isPending) return <ScreenSkeleton />;

  if (!data || data.row === null) {
    return (
      <Screen>
        <EmptyState title={t('compendium.unknownTitle')} message={t('compendium.unknownMessage')} />
      </Screen>
    );
  }

  const title = data.row.name;
  const body = (() => {
    switch (data.kind) {
      case 'spells':
        return <SpellDetail spell={data.row} />;
      case 'monsters':
        return <MonsterStatBlock monster={data.row} />;
      case 'equipment':
        return <EquipmentDetail item={data.row} />;
      case 'magic-items':
        return <MagicItemDetail item={data.row} />;
      case 'classes':
        return <ClassDetail cls={data.row} />;
      case 'races':
        return <RaceDetail race={data.row} traits={data.traits} />;
      case 'conditions':
        return <RuleDetail title={data.row.name} text={data.row.desc} />;
      case 'rules':
        return <RuleDetail title={data.row.name} text={data.row.desc} />;
      case 'feats':
        return <RuleDetail title={data.row.name} text={data.row.desc} />;
      case 'features':
        return (
          <RuleDetail
            title={data.row.name}
            subtitle={[
              refLabel(data.row.classIndex),
              data.row.level ? `level ${data.row.level}` : '',
            ]
              .filter(Boolean)
              .join(' · ')}
            text={data.row.desc}
          />
        );
    }
  })();

  return (
    <>
      <Stack.Screen options={{ title }} />
      <Screen>{body}</Screen>
    </>
  );
}
