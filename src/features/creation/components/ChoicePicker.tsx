import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import type { Choice } from '@/domain/srd';
import { useT } from '@/i18n';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

import { togglePick } from '../choices';
import { OptionCard } from './OptionCard';

interface Props {
  choice: Choice;
  picked: string[];
  onChange: (next: string[]) => void;
  /** Options already chosen elsewhere (for example a skill granted by the background). */
  taken?: ReadonlySet<string>;
  /** Overrides the prompt text. */
  heading?: string;
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { gap: t.space.sm },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'baseline',
      gap: t.space.md,
    },
  });

/** Generic "choose N from these" prompt. Enforces the limit and greys out taken options. */
export function ChoicePicker({ choice, picked, onChange, taken, heading }: Props) {
  const t = useT();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text variant="label" style={{ flex: 1 }}>
          {heading ?? choice.desc ?? t('creation.chooseN', { count: choice.choose })}
        </Text>
        <Text variant="label" tone="muted" accessibilityLiveRegion="polite">
          {t('creation.chosenOf', { done: picked.length, total: choice.choose })}
        </Text>
      </View>
      {choice.options.map((o) => {
        const isGroup = o.ref.startsWith('group:');
        const isTaken = !picked.includes(o.ref) && !!taken?.has(o.ref);
        return (
          <OptionCard
            key={o.ref}
            title={o.label}
            subtitle={
              isGroup
                ? t('creation.decideLater')
                : isTaken
                  ? t('creation.alreadyChosen')
                  : undefined
            }
            multi={choice.choose > 1}
            selected={picked.includes(o.ref)}
            disabled={isGroup || isTaken}
            onPress={() => onChange(togglePick(choice, picked, o.ref))}
          />
        );
      })}
    </View>
  );
}
