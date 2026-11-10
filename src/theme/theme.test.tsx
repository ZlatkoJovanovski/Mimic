import { render, screen } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';

import { ThemeContext } from './ThemeProvider';
import { createTheme, type Theme } from './tokens';
import { useStyles } from './use-styles';

const factory = (t: Theme) => StyleSheet.create({ box: { backgroundColor: t.colors.surface } });

function Probe() {
  const styles = useStyles(factory);
  return <Text testID="probe" style={styles.box} />;
}

function bg(scheme: 'light' | 'dark') {
  return render(
    <ThemeContext.Provider value={createTheme(scheme)}>
      <Probe />
    </ThemeContext.Provider>,
  );
}

describe('useStyles', () => {
  it('returns different colors per scheme', async () => {
    await bg('light');
    const light = StyleSheet.flatten(screen.getByTestId('probe').props.style).backgroundColor;
    screen.unmount();
    await bg('dark');
    const dark = StyleSheet.flatten(screen.getByTestId('probe').props.style).backgroundColor;
    expect(light).not.toEqual(dark);
  });
});

describe('createTheme', () => {
  it('uses a 48dp minimum touch target', () => {
    expect(createTheme('light').minTouch).toBe(48);
  });
});
