import Constants from 'expo-constants';
import { useRouter, type Href } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Text } from '@/components/ui/Text';
import { Tile } from '@/components/ui/Tile';
import { DISCLAIMER, SRD_ATTRIBUTION } from '@/features/settings/legal';
import { useT } from '@/i18n';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';
import { useTheme } from '@/theme/use-theme';

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    hero: { alignItems: 'center', gap: t.space.sm, paddingVertical: t.space.xl },
    logo: {
      width: 84,
      height: 84,
      borderRadius: t.radius.lg,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.colors.primary,
    },
    center: { textAlign: 'center' },
  });

export default function About() {
  const t = useT();
  const router = useRouter();
  const theme = useTheme();
  const styles = useStyles(makeStyles);
  const version = Constants.expoConfig?.version ?? '1.0.0';
  return (
    <Screen>
      <Card>
        <View style={styles.hero}>
          <View style={styles.logo}>
            <SymbolView
              name={{ ios: 'dice.fill', android: 'casino' }}
              size={44}
              tintColor={theme.colors.onPrimary}
            />
          </View>
          <Text variant="display" tone="primary">
            {t('about.title')}
          </Text>
          <Text style={styles.center}>{t('about.tagline')}</Text>
          <Text variant="label" tone="muted">
            {t('about.version', { version })}
          </Text>
        </View>
      </Card>
      <Card>
        <Text variant="label" tone="muted">
          {t('about.licenceLine')}
        </Text>
      </Card>
      <SectionHeader>{t('about.attributionTitle')}</SectionHeader>
      <Card>
        <Text variant="label">{SRD_ATTRIBUTION}</Text>
        <Text variant="label" tone="muted">
          {DISCLAIMER}
        </Text>
      </Card>
      <Tile
        title={t('about.licencesLink')}
        icon={{ ios: 'doc.text.fill', android: 'description' }}
        onPress={() => router.push('/more/licenses' as Href)}
      />
    </Screen>
  );
}
