import { RefreshControl } from 'react-native';

import { usePullRefresh } from '@/lib/use-pull-refresh';
import { useTheme } from '@/theme/use-theme';

/** The pull-down spinner in the app colours. Pass it as `refreshControl` to a list or scroll view. */
export function PullRefresh() {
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
