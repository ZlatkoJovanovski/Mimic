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
      <Text variant="title" accessibilityRole="header">
        {t('licenses.disclaimerTitle')}
      </Text>
      <Text variant="label">{DISCLAIMER}</Text>

      <Text variant="title" accessibilityRole="header">
        {t('licenses.srdTitle')}
      </Text>
      <Text variant="label">{SRD_ATTRIBUTION}</Text>
      <Text variant="label" tone="muted">
        {t('licenses.modified')}
      </Text>

      <Text variant="title" accessibilityRole="header">
        {t('licenses.creditsTitle')}
      </Text>
      {DATA_CREDITS.map((c) => (
        <Text key={c.name} variant="label">
          {c.text}
        </Text>
      ))}

      <Text variant="title" accessibilityRole="header">
        {t('licenses.oglTitle')}
      </Text>
      <Text variant="label">{OGL_NOTICE}</Text>

      <Text variant="title" accessibilityRole="header">
        {t('licenses.documentsTitle')}
      </Text>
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
