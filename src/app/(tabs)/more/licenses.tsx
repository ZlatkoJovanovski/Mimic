import { Linking, Pressable, StyleSheet } from 'react-native';

import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { SectionHeader } from '@/components/ui/SectionHeader';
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
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    doc: { gap: 2, paddingVertical: t.space.xs, minHeight: t.minTouch },
    pressed: { opacity: 0.7 },
  });

export default function Licenses() {
  const t = useT();
  const styles = useStyles(makeStyles);
  return (
    <Screen>
      <Card>
        <SectionHeader>{t('licenses.disclaimerTitle')}</SectionHeader>
        <Text variant="label">{DISCLAIMER}</Text>
      </Card>

      <Card>
        <SectionHeader>{t('licenses.srdTitle')}</SectionHeader>
        <Text variant="label">{SRD_ATTRIBUTION}</Text>
        <Text variant="label" tone="muted">
          {t('licenses.modified')}
        </Text>
      </Card>

      <Card>
        <SectionHeader>{t('licenses.creditsTitle')}</SectionHeader>
        {DATA_CREDITS.map((c) => (
          <Text key={c.name} variant="label">
            {c.text}
          </Text>
        ))}
      </Card>

      <Card>
        <SectionHeader>{t('licenses.oglTitle')}</SectionHeader>
        <Text variant="label">{OGL_NOTICE}</Text>
      </Card>

      <Card>
        <SectionHeader>{t('licenses.documentsTitle')}</SectionHeader>
        {OPEN5E_DOCUMENTS.map((d) => (
          <Pressable
            key={d.key}
            accessibilityRole="link"
            accessibilityLabel={d.name}
            onPress={() => d.url && void Linking.openURL(d.url)}
            style={({ pressed }) => [styles.doc, pressed && styles.pressed]}
          >
            <Text variant="label" tone="primary">
              {d.name}
            </Text>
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
      </Card>
    </Screen>
  );
}
