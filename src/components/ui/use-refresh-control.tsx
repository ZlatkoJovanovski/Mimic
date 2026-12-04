import type { ReactElement } from 'react';
import { RefreshControl } from 'react-native';

import { usePullRefresh } from '@/lib/use-pull-refresh';
import { useTheme } from '@/theme/use-theme';

/**
 * The pull-down spinner in the app colours, as a real RefreshControl element (a list clones it and
 * puts its content inside, so it cannot be wrapped in another component). Pass it as `refreshControl`.
 */
export function useRefreshControl(): ReactElement {
  const theme = useTheme();
  const { refreshing, onRefresh } = usePullRefresh();
  return (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={onRefresh}
      tintColor={theme.colors.primary}
      colors={[theme.colors.primary]}
      progressBackgroundColor={theme.colors.surfaceAlt}
    />
  );
}
