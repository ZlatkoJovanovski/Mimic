import { SectionHeader } from '@/components/ui/SectionHeader';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PaletteSwatches } from '@/features/settings/PaletteSwatches';
import { Chip } from '@/components/ui/Chip';
import { Screen } from '@/components/ui/Screen';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Text } from '@/components/ui/Text';
import { backupErrorMessage, useBackupActions } from '@/features/backup/use-backup';
import { useResetAll } from '@/features/settings/use-reset';
import { applyLanguage, useT, type LanguageSetting } from '@/i18n';
import {
  useSettings,
  type ColorSchemeSetting,
  type EncumbranceVariant,
  type HpMethod,
} from '@/stores/settings';

type ResetStep = 'idle' | 'warn' | 'confirm';

export default function Settings() {
  const t = useT();
  const router = useRouter();
  const s = useSettings();
  const { exportAll } = useBackupActions();
  const reset = useResetAll();
  const [step, setStep] = useState<ResetStep>('idle');
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const startExport = () => {
    setError(null);
    setNote(null);
    exportAll.mutate(undefined, {
      onSuccess: () => setNote(t('settings.reset.exported')),
      onError: (e) => setError(backupErrorMessage(e)),
    });
  };

  const wipe = () =>
    reset.mutate(undefined, {
      onSuccess: () => {
        setStep('idle');
        router.replace('/characters' as Href);
      },
      onError: () => setError(t('settings.reset.failed')),
    });

  return (
    <Screen>
      <Card>
        <SectionHeader>{t('settings.appearance')}</SectionHeader>
        <SegmentedControl<ColorSchemeSetting>
          options={[
            { value: 'system', label: t('settings.theme.system') },
            { value: 'light', label: t('settings.theme.light') },
            { value: 'dark', label: t('settings.theme.dark') },
          ]}
          value={s.colorScheme}
          onChange={s.setColorScheme}
        />
        <PaletteSwatches value={s.palette} onChange={s.setPalette} />
      </Card>

      <Card>
        <SectionHeader>{t('settings.language.title')}</SectionHeader>
        <SegmentedControl<LanguageSetting>
          options={[
            { value: 'system', label: t('settings.language.system') },
            { value: 'en', label: t('settings.language.en') },
            { value: 'mk', label: t('settings.language.mk') },
          ]}
          value={s.language}
          onChange={(language) => {
            s.setLanguage(language);
            void applyLanguage(language);
          }}
        />
        <Text variant="label" tone="muted">
          {t('settings.language.note')}
        </Text>
      </Card>

      <Card>
        <SectionHeader>{t('settings.rules')}</SectionHeader>
        <Text variant="label" tone="muted">
          {t('settings.encumbrance')}
        </Text>
        <SegmentedControl<EncumbranceVariant>
          options={[
            { value: 'off', label: t('settings.encumbranceOff') },
            { value: 'standard', label: t('settings.encumbranceStandard') },
            { value: 'variant', label: t('settings.encumbranceVariant') },
          ]}
          value={s.encumbranceVariant}
          onChange={s.setEncumbranceVariant}
        />
        <Text variant="label" tone="muted">
          {t(`settings.encumbranceHelp.${s.encumbranceVariant}`)}
        </Text>
        <Chip
          label={s.coinWeight ? t('settings.coinWeightOn') : t('settings.coinWeightOff')}
          accessibilityLabel={t('settings.coinWeight')}
          selected={s.coinWeight}
          onPress={() => s.setCoinWeight(!s.coinWeight)}
        />
        <Text variant="label" tone="muted">
          {t('settings.hpMethod')}
        </Text>
        <SegmentedControl<HpMethod>
          options={[
            { value: 'average', label: t('settings.hpAverage') },
            { value: 'roll', label: t('settings.hpRoll') },
            { value: 'manual', label: t('settings.hpManual') },
          ]}
          value={s.hpMethod}
          onChange={s.setHpMethod}
        />
      </Card>

      <Card>
        <SectionHeader>{t('settings.dice')}</SectionHeader>
        <Chip
          label={s.diceHaptics ? t('settings.hapticsOn') : t('settings.hapticsOff')}
          accessibilityLabel={t('settings.haptics')}
          selected={s.diceHaptics}
          onPress={() => s.setDiceHaptics(!s.diceHaptics)}
        />
        <Chip
          label={s.diceAnimation ? t('settings.diceAnimationOn') : t('settings.diceAnimationOff')}
          accessibilityLabel={t('settings.diceAnimation')}
          selected={s.diceAnimation}
          onPress={() => s.setDiceAnimation(!s.diceAnimation)}
        />
        <Chip
          label={s.shakeToRoll ? t('settings.shakeOn') : t('settings.shakeOff')}
          accessibilityLabel={t('settings.shake')}
          selected={s.shakeToRoll}
          onPress={() => s.setShakeToRoll(!s.shakeToRoll)}
        />
        <Chip
          label={s.uiHaptics ? t('settings.uiHapticsOn') : t('settings.uiHapticsOff')}
          accessibilityLabel={t('settings.uiHaptics')}
          selected={s.uiHaptics}
          onPress={() => s.setUiHaptics(!s.uiHaptics)}
        />
      </Card>

      <Card>
        <SectionHeader>{t('settings.data')}</SectionHeader>
        <Button
          label={t('settings.openBackup')}
          variant="secondary"
          onPress={() => router.push('/more/backup' as Href)}
        />
      </Card>

      <Card>
        <SectionHeader>{t('settings.reset.title')}</SectionHeader>
        <Text variant="label" tone="muted">
          {t('settings.reset.hint')}
        </Text>
        {step === 'idle' ? (
          <Button
            label={t('settings.reset.start')}
            variant="secondary"
            onPress={() => setStep('warn')}
          />
        ) : null}
        {step !== 'idle' ? (
          <>
            <Text tone="danger" accessibilityLiveRegion="polite">
              {t('settings.reset.warning')}
            </Text>
            <Button
              label={t('settings.reset.exportFirst')}
              disabled={exportAll.isPending}
              onPress={startExport}
            />
            {step === 'warn' ? (
              <Button
                label={t('settings.reset.continue')}
                variant="secondary"
                onPress={() => setStep('confirm')}
              />
            ) : (
              <Button
                label={t('settings.reset.confirm')}
                variant="danger"
                disabled={reset.isPending}
                onPress={wipe}
              />
            )}
            <Button
              label={t('settings.reset.cancel')}
              variant="secondary"
              onPress={() => setStep('idle')}
            />
          </>
        ) : null}
        {note ? (
          <Text tone="primary" accessibilityLiveRegion="polite">
            {note}
          </Text>
        ) : null}
        {error ? (
          <Text tone="danger" accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
      </Card>
    </Screen>
  );
}
