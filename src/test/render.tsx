import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { ThemeContext } from '@/theme/ThemeProvider';
import { createTheme, type ColorScheme } from '@/theme/tokens';

/** Render with the theme context, without the settings store or router. */
export function renderWithTheme(ui: ReactElement, scheme: ColorScheme = 'light') {
  return render(<ThemeContext.Provider value={createTheme(scheme)}>{ui}</ThemeContext.Provider>);
}
