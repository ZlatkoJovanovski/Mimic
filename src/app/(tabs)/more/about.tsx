import { SectionHeader } from '@/components/ui/SectionHeader';
import Constants from 'expo-constants';
import { useRouter, type Href } from 'expo-router';

import { ListItem } from '@/components/ui/ListItem';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { DISCLAIMER, SRD_ATTRIBUTION } from '@/features/settings/legal';
import { useT } from '@/i18n';

export default function About() {
  const t = useT();
  const router = useRouter();
  const version = Constants.expoConfig?.version ?? '1.0.0';
  return (
    <Screen>
      <Text variant="display" tone="primary">
        {t('about.title')}
      </Text>
      <Text>{t('about.tagline')}</Text>
      <Text variant="label" tone="muted">
        {t('about.version', { version })}
      </Text>
      <Text variant="label" tone="muted">
        {t('about.licenceLine')}
      </Text>
      <SectionHeader>{t('about.attributionTitle')}</SectionHeader>
      <Text variant="label">{SRD_ATTRIBUTION}</Text>
      <Text variant="label" tone="muted">
        {DISCLAIMER}
      </Text>
      <ListItem
        title={t('about.licencesLink')}
        onPress={() => router.push('/more/licenses' as Href)}
      />
    </Screen>
  );
}
