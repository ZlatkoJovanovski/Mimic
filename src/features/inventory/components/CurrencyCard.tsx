import { SectionHeader } from '@/components/ui/SectionHeader';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { LabeledInput } from '@/features/creation/components/LabeledInput';
import { useT } from '@/i18n';
import {
  COIN_VALUE,
  exchange,
  formatPurse,
  fromCp,
  pay,
  toCp,
  type Coin,
  type Purse,
} from '@/rules/currency';

const COINS: Coin[] = ['pp', 'gp', 'ep', 'sp', 'cp'];

interface Props {
  purse: Purse;
  onChange: (purse: Purse) => void;
}

/** Coins, with gain, spend (making change), convert and simplify. */
export function CurrencyCard({ purse, onChange }: Props) {
  const t = useT();
  const [amount, setAmount] = useState('');
  const [coin, setCoin] = useState<Coin>('gp');
  const [to, setTo] = useState<Coin>('gp');
  const [message, setMessage] = useState<string | null>(null);

  const n = Number(amount.replace(/[^0-9]/g, '')) || 0;
  const apply = (next: Purse | null, failure: string) => {
    if (!next) {
      setMessage(failure);
      return;
    }
    setMessage(null);
    setAmount('');
    onChange(next);
  };

  return (
    <Card>
      <SectionHeader>{t('inventory.coins')}</SectionHeader>
      <View accessible accessibilityLabel={formatPurse(purse)} style={{ gap: 4 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {COINS.map((c) => (
            <View key={c} style={{ alignItems: 'center' }}>
              <Text variant="title">{purse[c]}</Text>
              <Text variant="label" tone="muted">
                {c}
              </Text>
            </View>
          ))}
        </View>
        <Text variant="label" tone="muted">
          {t('inventory.totalValue', { gp: (toCp(purse) / COIN_VALUE.gp).toFixed(2) })}
        </Text>
      </View>

      <LabeledInput
        label={t('inventory.amount')}
        value={amount}
        onChangeText={(v) => setAmount(v.replace(/[^0-9]/g, ''))}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {COINS.map((c) => (
          <Chip
            key={c}
            label={c}
            accessibilityLabel={t('inventory.coinName', { coin: c })}
            selected={coin === c}
            onPress={() => setCoin(c)}
          />
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Button
          label={t('inventory.gain')}
          disabled={n === 0}
          onPress={() => apply({ ...purse, [coin]: purse[coin] + n }, '')}
        />
        <Button
          label={t('inventory.spend')}
          variant="secondary"
          disabled={n === 0}
          onPress={() => apply(pay(purse, n * COIN_VALUE[coin]), t('inventory.notEnough'))}
        />
      </View>

      <Text variant="label" tone="muted">
        {t('inventory.convertTo')}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {COINS.map((c) => (
          <Chip
            key={c}
            label={c}
            accessibilityLabel={t('inventory.convertToCoin', { coin: c })}
            selected={to === c}
            onPress={() => setTo(c)}
          />
        ))}
        <Button
          label={t('inventory.convert')}
          variant="secondary"
          disabled={n === 0 || to === coin}
          onPress={() => apply(exchange(purse, coin, to, n), t('inventory.cannotConvert'))}
        />
      </View>
      <Button
        label={t('inventory.simplify')}
        variant="secondary"
        onPress={() => apply(fromCp(toCp(purse)), '')}
      />
      {message ? (
        <Text variant="label" tone="danger" accessibilityLiveRegion="polite">
          {message}
        </Text>
      ) : null}
    </Card>
  );
}
