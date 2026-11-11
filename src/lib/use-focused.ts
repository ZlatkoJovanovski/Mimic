import * as router from 'expo-router';

/**
 * Is this screen the one being shown? Screens under another screen stay mounted in a stack, so
 * their queries keep refetching after every change. Pausing them until they are shown again saves
 * that work. Where there is no navigator (some tests mock the router) a screen counts as focused.
 */
export const useScreenFocused: () => boolean =
  typeof router.useIsFocused === 'function' ? router.useIsFocused : () => true;
