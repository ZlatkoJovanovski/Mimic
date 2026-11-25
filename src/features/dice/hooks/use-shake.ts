import { Accelerometer } from 'expo-sensors';
import { useEffect, useRef } from 'react';

import { createShakeDetector } from '@/lib/shake';

/**
 * Calls `onShake` when the phone is shaken. It only listens while `enabled` is true, so the
 * sensor is off when the screen is not shown or the setting is off. A phone without the sensor
 * simply never shakes.
 */
export function useShake(onShake: () => void, enabled: boolean) {
  const callback = useRef(onShake);
  useEffect(() => {
    callback.current = onShake;
  });

  useEffect(() => {
    if (!enabled) return;
    const detect = createShakeDetector();
    let subscription: { remove: () => void } | null = null;
    try {
      Accelerometer.setUpdateInterval(80);
      subscription = Accelerometer.addListener(({ x, y, z }) => {
        if (detect({ x, y, z, t: Date.now() })) callback.current();
      });
    } catch {
      // No accelerometer: nothing to do.
    }
    return () => subscription?.remove();
  }, [enabled]);
}
