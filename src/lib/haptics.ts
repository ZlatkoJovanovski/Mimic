import * as Haptics from 'expo-haptics';

import { useSettings } from '@/stores/settings';

const enabled = () => useSettings.getState().uiHaptics;
const quiet = (p: Promise<void>) => void p.catch(() => {});

/** Small vibrations for interface actions. They do nothing when the user turned them off. */
export const haptic = {
  /** Flipping a switch or a slot circle. */
  select: () => {
    if (enabled()) quiet(Haptics.selectionAsync());
  },
  /** A button that changes something right away (next turn, damage). */
  impact: () => {
    if (enabled()) quiet(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
  },
  /** An action that finished well (a spell was cast, a rest was taken). */
  success: () => {
    if (enabled()) quiet(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
  },
};
