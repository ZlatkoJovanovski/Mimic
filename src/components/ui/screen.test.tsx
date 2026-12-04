import '@/i18n';

import { renderHook, screen } from '@testing-library/react-native';
import { RefreshControl, Text } from 'react-native';

import { ThemeProvider } from '@/theme/ThemeProvider';
import { renderWithTheme } from '@/test/render';

import { Screen } from './Screen';
import { useRefreshControl } from './use-refresh-control';

describe('Screen', () => {
  it('shows its content', async () => {
    await renderWithTheme(
      <Screen>
        <Text>Hello</Text>
      </Screen>,
    );
    expect(screen.getByText('Hello')).toBeTruthy();
  });

  it('pulls down with a real RefreshControl element', async () => {
    // A list clones this element and puts its content inside, so it must not be wrapped in
    // another component (that would leave the screen empty).
    const { result } = await renderHook(() => useRefreshControl(), { wrapper: ThemeProvider });
    expect(result.current.type).toBe(RefreshControl);
  });
});
