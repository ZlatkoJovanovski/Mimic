import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View, type DimensionValue } from 'react-native';

import { useT } from '@/i18n';
import { useReduceMotion } from '@/lib/use-reduce-motion';
import type { Theme } from '@/theme/tokens';
import { useStyles } from '@/theme/use-styles';

import { Screen } from './Screen';

interface BlockProps {
  height?: number;
  width?: DimensionValue;
  radius?: number;
}

const makeStyles = (t: Theme) =>
  StyleSheet.create({
    block: { backgroundColor: t.colors.surfaceAlt, borderWidth: 1, borderColor: t.colors.border },
    group: { gap: t.space.md },
  });

/** A grey block that gently pulses while content loads. It stands still when motion is reduced. */
export function Skeleton({ height = 20, width = '100%', radius = 8 }: BlockProps) {
  const styles = useStyles(makeStyles);
  const reduceMotion = useReduceMotion();
  const [opacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (reduceMotion) {
      opacity.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.45, duration: 800, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 800, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduceMotion, opacity]);

  return (
    <Animated.View
      style={[styles.block, { height, width, borderRadius: radius, opacity }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}

/** A full screen of placeholder blocks, announced to screen readers as "Loading". */
export function ScreenSkeleton() {
  const styles = useStyles(makeStyles);
  const t = useT();
  return (
    <Screen>
      <View
        style={styles.group}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={t('common.loading')}
        accessibilityLiveRegion="polite"
      >
        <Skeleton height={28} width="60%" />
        <Skeleton height={16} width="40%" />
        <Skeleton height={96} />
        <Skeleton height={96} />
        <Skeleton height={56} />
      </View>
    </Screen>
  );
}

/** Three placeholder cards for a list that is still loading. */
export function ListSkeleton() {
  const styles = useStyles(makeStyles);
  const t = useT();
  return (
    <View
      style={styles.group}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t('common.loading')}
      accessibilityLiveRegion="polite"
    >
      <Skeleton height={96} radius={12} />
      <Skeleton height={96} radius={12} />
      <Skeleton height={96} radius={12} />
    </View>
  );
}
