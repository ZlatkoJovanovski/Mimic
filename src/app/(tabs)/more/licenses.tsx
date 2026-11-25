import { SectionHeader } from '@/components/ui/SectionHeader';
import { Linking, Pressable } from 'react-native';

import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import {
  DATA_CREDITS,
  DISCLAIMER,
  licenceLabel,
  OGL_NOTICE,
  OPEN5E_DOCUMENTS,
  SRD_ATTRIBUTION,
} from '@/features/settings/legal';
import { useT } from '@/i18n';

export default function Licenses() {
  const t = useT();
  return (
    <Screen>
      <SectionHeader>{t('licenses.disclaimerTitle')}</SectionHeader>
      <Text variant="label">{DISCLAIMER}</Text>

      <SectionHeader>{t('licenses.srdTitle')}</SectionHeader>
      <Text variant="label">{SRD_ATTRIBUTION}</Text>
      <Text variant="label" tone="muted">
        {t('licenses.modified')}
      </Text>

      <SectionHeader>{t('licenses.creditsTitle')}</SectionHeader>
      {DATA_CREDITS.map((c) => (
        <Text key={c.name} variant="label">
          {c.text}
        </Text>
      ))}

      <SectionHeader>{t('licenses.oglTitle')}</SectionHeader>
      <Text variant="label">{OGL_NOTICE}</Text>

      <SectionHeader>{t('licenses.documentsTitle')}</SectionHeader>
      {OPEN5E_DOCUMENTS.map((d) => (
        <Pressable
          key={d.key}
          accessibilityRole="link"
          accessibilityLabel={d.name}
          onPress={() => d.url && void Linking.openURL(d.url)}
          style={{ gap: 2 }}
        >
          <Text variant="label">{d.name}</Text>
          <Text variant="label" tone="muted">
            {d.author}
          </Text>
          <Text variant="label" tone="muted">
            {t('licenses.documentLine', {
              publisher: d.publisher,
              year: d.year,
              licence: d.licences.map(licenceLabel).join(' + '),
            })}
          </Text>
        </Pressable>
      ))}
    </Screen>
  );
}
