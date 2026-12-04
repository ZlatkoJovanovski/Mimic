import { useCallback, useState } from 'react';

import { queryClient } from '@/lib/query-client';

/** Shortest time the spinner stays up, so a very quick reload still reads as a refresh. */
const MIN_SPIN_MS = 450;

/**
 * Pull-to-refresh: reloads everything the screen on display has loaded from the local databases.
 * Give `refreshing` and `onRefresh` to a RefreshControl.
 */
export function usePullRefresh() {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        queryClient.refetchQueries({ type: 'active' }),
        new Promise((resolve) => setTimeout(resolve, MIN_SPIN_MS)),
      ]);
    } catch {
      // A failed reload keeps what was on screen.
    } finally {
      setRefreshing(false);
    }
  }, []);
  return { refreshing, onRefresh };
}
