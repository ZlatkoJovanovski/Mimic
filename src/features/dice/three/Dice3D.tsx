import { GLView } from 'expo-gl';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';

import { DiceScene, type DieSpec, type SceneColors } from './engine';

interface Props {
  /** One entry per 3D die (a percentile roll is two dice). Change the key to throw again. */
  specs: DieSpec[];
  colors: SceneColors;
  instant: boolean;
  /** Called when the 3D scene could not start, so the caller can show the flat dice instead. */
  onError: () => void;
  /** Called when the dice have come to rest. */
  onSettled?: () => void;
}

const styles = StyleSheet.create({ fill: { flex: 1, alignSelf: 'stretch' } });

/** The dice thrown on a table in real 3D. Mount it with a new `key` for every roll. */
export function Dice3D({ specs, colors, instant, onError, onSettled }: Props) {
  const [scene] = useState(() => new DiceScene());
  useEffect(() => () => scene.dispose(), [scene]);
  return (
    <GLView
      style={styles.fill}
      msaaSamples={4}
      onContextCreate={(gl) => {
        try {
          scene.start(gl, specs, { instant, colors, onSettled });
        } catch (e) {
          console.warn('[dice3d] could not start the scene', e);
          onError();
        }
      }}
    />
  );
}
