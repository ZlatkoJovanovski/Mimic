import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithTheme } from '@/test/render';

import { Button } from './Button';
import { SegmentedControl } from './SegmentedControl';
import { Stepper } from './Stepper';

describe('Stepper', () => {
  it('clamps to min and max via the buttons', async () => {
    const onChange = jest.fn();
    await renderWithTheme(
      <Stepper label="Level" value={20} min={1} max={20} onChange={onChange} />,
    );
    // At max the increase button is disabled.
    expect(screen.getByLabelText('Increase Level').props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(screen.getByLabelText('Decrease Level'));
    expect(onChange).toHaveBeenCalledWith(19);
  });

  it('supports accessibility increment/decrement actions', async () => {
    const onChange = jest.fn();
    await renderWithTheme(
      <Stepper label="HP" value={5} min={0} max={6} step={2} onChange={onChange} />,
    );
    const node = screen.getByLabelText('HP');
    await fireEvent(node, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(onChange).toHaveBeenLastCalledWith(6); // 5 + 2 clamped to max 6
    await fireEvent(node, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    expect(onChange).toHaveBeenLastCalledWith(3);
  });
});

describe('SegmentedControl', () => {
  const options = [
    { value: 'a', label: 'Alpha' },
    { value: 'b', label: 'Beta' },
  ];

  it('marks the selected option and reports changes', async () => {
    const onChange = jest.fn();
    await renderWithTheme(<SegmentedControl options={options} value="a" onChange={onChange} />);
    expect(screen.getByLabelText('Alpha').props.accessibilityState.selected).toBe(true);
    expect(screen.getByLabelText('Beta').props.accessibilityState.selected).toBe(false);
    await fireEvent.press(screen.getByLabelText('Beta'));
    expect(onChange).toHaveBeenCalledWith('b');
  });
});

describe('Button', () => {
  it('does not fire when disabled', async () => {
    const onPress = jest.fn();
    await renderWithTheme(<Button label="Save" disabled onPress={onPress} />);
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(onPress).not.toHaveBeenCalled();
  });

  it('fires when enabled', async () => {
    const onPress = jest.fn();
    await renderWithTheme(<Button label="Save" onPress={onPress} />);
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
