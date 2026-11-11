import { screen } from '@testing-library/react-native';
import { Pressable, Text, TextInput, View } from 'react-native';

import { findA11yProblems, expectAccessible } from './a11y';
import { renderWithTheme } from './render';

const problems = () => findA11yProblems(screen.toJSON() as never);

describe('accessibility checker', () => {
  it('accepts named controls (label or text) and labelled inputs', async () => {
    await renderWithTheme(
      <View>
        <Pressable accessibilityRole="button" accessibilityLabel="Save" onPress={() => {}} />
        <Pressable accessibilityRole="button" onPress={() => {}}>
          <Text>Cancel</Text>
        </Pressable>
        <TextInput accessibilityLabel="Name" />
      </View>,
    );
    expect(problems()).toEqual([]);
    expectAccessible();
  });

  it('reports a button with no name', async () => {
    await renderWithTheme(
      <Pressable accessibilityRole="button" onPress={() => {}}>
        <View />
      </Pressable>,
    );
    expect(problems().map((p) => p.problem)).toEqual(['button without a name']);
  });

  it('reports a pressable with no role and an input with no label', async () => {
    await renderWithTheme(
      <View>
        <Pressable onPress={() => {}}>
          <Text>Tap</Text>
        </Pressable>
        <TextInput />
      </View>,
    );
    expect(
      problems()
        .map((p) => p.problem)
        .sort(),
    ).toEqual(['pressable without a role', 'text field without a label']);
  });

  it('ignores things hidden from screen readers', async () => {
    await renderWithTheme(
      <View accessibilityElementsHidden>
        <Pressable accessibilityRole="button" onPress={() => {}} />
      </View>,
    );
    expect(problems()).toEqual([]);
  });

  it('does not count hidden text as a name', async () => {
    await renderWithTheme(
      <Pressable accessibilityRole="button" onPress={() => {}}>
        <Text accessibilityElementsHidden>●</Text>
      </Pressable>,
    );
    expect(problems()).toHaveLength(1);
  });
});
