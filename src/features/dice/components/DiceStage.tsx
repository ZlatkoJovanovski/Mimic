import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';

import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { useReduceMotion } from '@/lib/use-reduce-motion';
import { useDiceStage } from '@/stores/dice-stage';
import { useSettings } from '@/stores/settings';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';
import { useTheme } from '@/theme/use-theme';

import { dieFacets, dieOutline } from '../die-shape';
import { MAX_STAGE_DICE, type StageDie } from '../stage';

/** How long the dice tumble, and how long the result stays before the stage closes by itself. */
export const TUMBLE_MS = 1000;
export const LINGER_MS = 1800;
const DIE_SIZE = 84;

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    scrim: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.55)',
      alignItems: 'center',
      justifyContent: 'center',
      padding: t.space.xl,
      gap: t.space.xl,
    },
    row: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: t.space.md,
    },
    die: { width: DIE_SIZE, height: DIE_SIZE, alignItems: 'center', justifyContent: 'center' },
    dieValue: { position: 'absolute', color: t.colors.text },
    dropped: { opacity: 0.4 },
    summary: { alignItems: 'center', gap: t.space.xs },
    total: { color: '#FFFFFF' },
    sub: { color: '#FFFFFF' },
  });

interface DieProps {
  die: StageDie;
  index: number;
  reduce: boolean;
  highlight: 'crit' | 'fumble' | null;
}

/** One die: it drops in, tumbles with changing faces, and settles on the real result. */
function TumblingDie({ die, index, reduce, highlight }: DieProps) {
  const theme = useTheme();
  const styles = useStyles(makeStyles);
  const [progress] = useState(() => new Animated.Value(reduce ? 1 : 0));
  // A face that is only shown while the die tumbles; null means "show the real result".
  const [flicker, setFlicker] = useState<number | null>(null);

  useEffect(() => {
    if (reduce) return;
    const delay = index * 90;
    Animated.timing(progress, {
      toValue: 1,
      duration: TUMBLE_MS,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
    // The face changes while the die is moving, then settles on the real value.
    const timer = setInterval(() => setFlicker(1 + Math.floor(Math.random() * die.sides)), 70);
    const stop = setTimeout(
      () => {
        clearInterval(timer);
        setFlicker(null);
      },
      delay + TUMBLE_MS - 120,
    );
    return () => {
      clearInterval(timer);
      clearTimeout(stop);
    };
  }, [die.sides, index, progress, reduce]);

  const fill =
    highlight === 'crit'
      ? theme.colors.accent
      : highlight === 'fumble'
        ? theme.colors.danger
        : theme.colors.surfaceAlt;
  const ink = highlight ? theme.colors.surface : theme.colors.text;
  const spin = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', `${(index % 2 === 0 ? 1 : -1) * (540 + index * 70)}deg`],
  });
  const fall = progress.interpolate({
    inputRange: [0, 0.55, 0.75, 0.9, 1],
    outputRange: [-320, 0, -36, 0, 0],
  });
  const grow = progress.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.5, 1.1, 1] });

  return (
    <Animated.View
      testID={`stage-die-${index}`}
      style={[
        styles.die,
        !die.kept && styles.dropped,
        { transform: [{ translateY: fall }, { rotate: spin }, { scale: grow }] },
      ]}
    >
      <Svg width={DIE_SIZE} height={DIE_SIZE} viewBox="0 0 100 100">
        <Polygon
          points={dieOutline(die.sides)}
          fill={fill}
          stroke={theme.colors.primary}
          strokeWidth={4}
          strokeLinejoin="round"
        />
        {dieFacets(die.sides).map((points) => (
          <Polygon
            key={points}
            points={points}
            fill="none"
            stroke={theme.colors.primary}
            strokeWidth={1.5}
            strokeOpacity={0.5}
            strokeLinejoin="round"
          />
        ))}
      </Svg>
      <Text
        variant="title"
        style={[styles.dieValue, { color: ink }]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {flicker ?? die.value}
      </Text>
    </Animated.View>
  );
}

/**
 * Shows the dice of the latest roll on top of the screen: they fall in, tumble and land on the
 * real result, with the total below. Tap anywhere to close it; it also closes by itself.
 * The roll is already decided when this appears; this is only the picture of it.
 */
export function DiceStage() {
  const t = useT();
  const styles = useStyles(makeStyles);
  const reduce = useReduceMotion();
  const enabled = useSettings((s) => s.diceAnimation);
  const roll = useDiceStage((s) => s.roll);
  const dismiss = useDiceStage((s) => s.dismiss);

  useEffect(() => {
    if (!roll) return;
    const timer = setTimeout(dismiss, (reduce ? 0 : TUMBLE_MS + roll.dice.length * 90) + LINGER_MS);
    return () => clearTimeout(timer);
  }, [roll, reduce, dismiss]);

  const shownDice = useMemo(() => roll?.dice.slice(0, MAX_STAGE_DICE) ?? [], [roll]);
  if (!roll || !enabled) return null;
  const extra = roll.dice.length - shownDice.length;

  const label = `${roll.label ? `${roll.label}: ` : ''}${roll.total}`;
  return (
    <Modal transparent animationType="fade" statusBarTranslucent onRequestClose={dismiss}>
      <Pressable
        testID="dice-stage"
        style={styles.scrim}
        onPress={dismiss}
        accessibilityRole="button"
        accessibilityLabel={t('dice.stageClose', { result: label })}
      >
        <View key={roll.id} style={styles.row}>
          {shownDice.map((die, i) => (
            <TumblingDie
              key={`${roll.id}-${i}`}
              die={die}
              index={i}
              reduce={reduce}
              highlight={
                i === 0 && roll.natural !== null && die.sides === 20
                  ? roll.natural === 20
                    ? 'crit'
                    : roll.natural === 1
                      ? 'fumble'
                      : null
                  : null
              }
            />
          ))}
        </View>
        <View style={styles.summary} accessibilityLiveRegion="polite">
          {roll.label ? (
            <Text variant="label" style={styles.sub}>
              {roll.label}
            </Text>
          ) : null}
          <Text variant="display" style={styles.total}>
            {roll.total}
          </Text>
          <Text variant="label" style={styles.sub}>
            {roll.expression}
            {extra > 0 ? ` · ${t('dice.stageMore', { count: extra })}` : ''}
          </Text>
        </View>
      </Pressable>
    </Modal>
  );
}
