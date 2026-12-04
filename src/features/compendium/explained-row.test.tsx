import '@/i18n';

import { fireEvent, screen } from '@testing-library/react-native';

import { renderWithTheme } from '@/test/render';

import { ExplainedRow } from './components/ExplainedRow';

const row = (onAction = jest.fn()) => (
  <ExplainedRow
    title="Longsword"
    kind="Weapon"
    highlights="1d8 slashing · versatile (1d10 two-handed)"
    facts="15 gp · 3 lb"
    help={['Versatile: one-handed damage, or the larger die in two hands.']}
    actionLabel="Add"
    actionAccessibilityLabel="Add Longsword"
    onAction={onAction}
  />
);

describe('ExplainedRow', () => {
  it('shows what matters about the item up front', async () => {
    await renderWithTheme(row());
    expect(screen.getByText('Longsword')).toBeTruthy();
    expect(screen.getByText('1d8 slashing · versatile (1d10 two-handed)')).toBeTruthy();
    expect(screen.getByText('15 gp · 3 lb')).toBeTruthy();
    expect(screen.queryByText(/larger die in two hands/)).toBeNull();
  });

  it('opens the explanations, and closes them again', async () => {
    await renderWithTheme(row());
    await fireEvent.press(screen.getByLabelText('Show details for Longsword'));
    expect(screen.getByText(/larger die in two hands/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Hide details for Longsword'));
    expect(screen.queryByText(/larger die in two hands/)).toBeNull();
  });

  it('adds with the button', async () => {
    const onAction = jest.fn();
    await renderWithTheme(row(onAction));
    await fireEvent.press(screen.getByLabelText('Add Longsword'));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('has no details switch when there is nothing more to say', async () => {
    await renderWithTheme(
      <ExplainedRow
        title="Rope"
        actionLabel="Add"
        actionAccessibilityLabel="Add Rope"
        onAction={jest.fn()}
      />,
    );
    expect(screen.queryByLabelText('Show details for Rope')).toBeNull();
  });
});
