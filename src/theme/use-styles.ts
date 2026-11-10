import { useMemo } from 'react';

import type { Theme } from './tokens';
import { useTheme } from './use-theme';

/**
 * Build themed styles once per theme change.
 * Usage: const styles = useStyles((t) => StyleSheet.create({ box: { backgroundColor: t.colors.surface } }));
 * Pass a stable factory (module-level function) to keep the memoization effective.
 */
export function useStyles<T>(factory: (theme: Theme) => T): T {
  const theme = useTheme();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => factory(theme), [theme]);
}
