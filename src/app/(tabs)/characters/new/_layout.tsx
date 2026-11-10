import { Stack } from 'expo-router';

import { useT } from '@/i18n';

/** The creation wizard. The draft is persisted, so leaving and returning keeps your progress. */
export default function NewCharacterLayout() {
  const t = useT();
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: t('creation.title') }} />
      <Stack.Screen name="race" options={{ title: t('creation.raceTitle') }} />
      <Stack.Screen name="class" options={{ title: t('creation.classTitle') }} />
      <Stack.Screen name="abilities" options={{ title: t('creation.abilitiesTitle') }} />
      <Stack.Screen name="background" options={{ title: t('creation.backgroundTitle') }} />
      <Stack.Screen name="skills" options={{ title: t('creation.skillsTitle') }} />
      <Stack.Screen name="equipment" options={{ title: t('creation.equipmentTitle') }} />
      <Stack.Screen name="spells" options={{ title: t('creation.spellsTitle') }} />
      <Stack.Screen name="review" options={{ title: t('creation.reviewTitle') }} />
    </Stack>
  );
}
