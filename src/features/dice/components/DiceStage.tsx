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
import { loadDice3D } from '../three/load';
import { hexToNumber, specsFor } from '../three/specs';
import { MAX_STAGE_DICE, type StageDie } from '../stage';

/** How long the dice tumble, and how long the fade-out after a tap takes. */
export const TUMBLE_MS = 1300;
export const FADE_MS = 250;
const DIE_SIZE = 84;

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    fill: { flex: 1 },
    scrim: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.55)',
      alignItems: 'center',
      justifyContent: 'flex-start',
      padding: t.space.xl,
      paddingTop: t.space.xxl * 2,
      paddingBottom: t.space.xxl,
      gap: t.space.xl,
    },
    canvas: { flex: 1, alignSelf: 'stretch' },
    row: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: t.space.md,
    },
    die: {
      width: DIE_SIZE,
      height: DIE_SIZE + 16,
      alignItems: 'center',
      justifyContent: 'flex-start',
    },
    body: { width: DIE_SIZE, height: DIE_SIZE, alignItems: 'center', justifyContent: 'center' },
    dieValue: { position: 'absolute', color: t.colors.text },
    dropped: { opacity: 0.4 },
    face: { position: 'absolute', width: DIE_SIZE, height: DIE_SIZE, backfaceVisibility: 'hidden' },
    shadow: {
      position: 'absolute',
      bottom: 0,
      width: DIE_SIZE * 0.8,
      height: 12,
      borderRadius: 999,
      backgroundColor: '#000000',
    },
    summary: { alignItems: 'center', gap: t.space.xs },
    summaryAlone: { flex: 1, justifyContent: 'center' },
    flatDice: { flex: 1, alignItems: 'center', justifyContent: 'center' },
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
  // Whole turns only, so the die always lands face up with its number the right way round.
  const turnsX = (index % 2 === 0 ? 2 : -2) - (index % 3 === 0 ? 1 : 0);
  const turnsY = (index % 2 === 0 ? -3 : 3) + (index % 3 === 1 ? 1 : 0);
  const turnsZ = index % 2 === 0 ? 1 : -1;
  const deg = (turns: number) =>
    progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${turns * 360}deg`] });
  const fall = progress.interpolate({
    inputRange: [0, 0.55, 0.75, 0.9, 1],
    outputRange: [-320, 0, -36, 0, 0],
  });
  const grow = progress.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.5, 1.1, 1] });
  const shadowScale = progress.interpolate({
    inputRange: [0, 0.55, 0.75, 0.9, 1],
    outputRange: [0.2, 1, 0.6, 1, 1],
  });
  const shadowOpacity = progress.interpolate({
    inputRange: [0, 0.55, 1],
    outputRange: [0, 0.35, 0.35],
  });

  const outline = dieOutline(die.sides);
  const facets = dieFacets(die.sides);
  return (
    <View testID={`stage-die-${index}`} style={[styles.die, !die.kept && styles.dropped]}>
      <Animated.View
        style={[styles.shadow, { opacity: shadowOpacity, transform: [{ scaleX: shadowScale }] }]}
      />
      <Animated.View
        style={[
          styles.body,
          {
            transform: [
              { translateY: fall },
              { scale: grow },
              { perspective: 600 },
              { rotateX: deg(turnsX) },
              { rotateY: deg(turnsY) },
              { rotateZ: deg(turnsZ) },
            ],
          },
        ]}
      >
        <View style={[styles.face, { transform: [{ rotateY: '180deg' }] }]}>
          <Svg width={DIE_SIZE} height={DIE_SIZE} viewBox="0 0 100 100">
            <Polygon
              points={outline}
              fill={theme.colors.primary}
              stroke={theme.colors.primary}
              strokeWidth={4}
              strokeLinejoin="round"
            />
          </Svg>
        </View>
        <View style={styles.face}>
          <Svg width={DIE_SIZE} height={DIE_SIZE} viewBox="0 0 100 100">
            <Polygon
              points={outline}
              fill={fill}
              stroke={theme.colors.primary}
              strokeWidth={4}
              strokeLinejoin="round"
            />
            {facets.map((points) => (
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
          <View style={styles.body}>
            <Text
              variant="title"
              style={{ color: ink }}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              {flicker ?? die.value}
            </Text>
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

/**
 * Shows the dice of the latest roll on top of the screen: they fall in, tumble in 3D and land on
 * the real result, with the total below. It stays until you tap, then fades away.
 * The roll is already decided when this appears; this is only the picture of it.
 */
export function DiceStage() {
  const t = useT();
  const styles = useStyles(makeStyles);
  const reduce = useReduceMotion();
  const enabled = useSettings((s) => s.diceAnimation);
  const roll = useDiceStage((s) => s.roll);
  const dismiss = useDiceStage((s) => s.dismiss);

  const [opacity] = useState(() => new Animated.Value(1));
  const rollId = roll?.id;
  useEffect(() => {
    opacity.setValue(1);
  }, [rollId, opacity]);

  const close = () => {
    if (reduce) {
      dismiss();
      return;
    }
    Animated.timing(opacity, { toValue: 0, duration: FADE_MS, useNativeDriver: true }).start();
    setTimeout(dismiss, FADE_MS);
  };

  // The 3D dice, if the graphics library is there; the flat dice below are the fallback.
  const [Dice3D] = useState(() => loadDice3D());
  const [failed3D, setFailed3D] = useState(false);
  // The total appears once the dice have landed; until then only the dice are shown.
  const [revealedId, setRevealedId] = useState<number | null>(null);
  // The flat dice reveal after their tumble; the 3D dice say when they have come to rest (the timer
  // is only a safety net for them).
  const use3D = Dice3D !== null && !failed3D;
  useEffect(() => {
    if (rollId === undefined) return;
    const timer = setTimeout(() => setRevealedId(rollId), use3D ? 8000 : 1500);
    return () => clearTimeout(timer);
  }, [rollId, use3D]);

  const shownDice = useMemo(() => roll?.dice.slice(0, MAX_STAGE_DICE) ?? [], [roll]);
  const highlightOf = (i: number, die: { sides: number }): 'crit' | 'fumble' | null =>
    roll && i === 0 && roll.natural !== null && die.sides === 20
      ? roll.natural === 20
        ? 'crit'
        : roll.natural === 1
          ? 'fumble'
          : null
      : null;
  const specs = useMemo(
    () =>
      specsFor(
        shownDice.map((d, i) => ({
          sides: d.sides,
          value: d.value,
          kept: d.kept,
          tint: highlightOf(i, d) ?? 'normal',
        })),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [shownDice],
  );
  const theme = useTheme();
  if (!roll || !enabled) return null;
  // With no dice to wait for (a flat damage amount) the number is shown straight away.
  const revealed =
    reduce || shownDice.length === 0 || (rollId !== undefined && revealedId === rollId);
  const extra = roll.dice.length - shownDice.length;

  const label = `${roll.label ? `${roll.label}: ` : ''}${roll.total}`;
  return (
    <Modal transparent animationType="none" statusBarTranslucent onRequestClose={close}>
      <Pressable
        testID="dice-stage"
        style={styles.fill}
        onPress={close}
        accessibilityRole="button"
        accessibilityLabel={t('dice.stageClose', { result: label })}
      >
        <Animated.View style={[styles.scrim, { opacity }]}>
          <View
            style={[
              styles.summary,
              shownDice.length === 0 && styles.summaryAlone,
              { opacity: revealed ? 1 : 0 },
            ]}
            accessibilityLiveRegion="polite"
          >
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
          {shownDice.length === 0 ? null : Dice3D && specs && specs.length > 0 && !failed3D ? (
            <View style={styles.canvas} testID="dice-3d">
              <Dice3D
                key={roll.id}
                specs={specs}
                instant={reduce}
                onError={() => setFailed3D(true)}
                onSettled={() => setRevealedId(roll.id)}
                colors={{
                  die: hexToNumber(theme.colors.primary),
                  crit: hexToNumber(theme.colors.accent),
                  fumble: hexToNumber(theme.colors.danger),
                  ink: hexToNumber(theme.colors.onPrimary),
                  edge: 0x000000,
                }}
              />
            </View>
          ) : (
            <View key={roll.id} style={styles.flatDice}>
              <View style={styles.row}>
                {shownDice.map((die, i) => (
                  <TumblingDie
                    key={`${roll.id}-${i}`}
                    die={die}
                    index={i}
                    reduce={reduce}
                    highlight={highlightOf(i, die)}
                  />
                ))}
              </View>
            </View>
          )}
        </Animated.View>
      </Pressable>
    </Modal>
  );
}
