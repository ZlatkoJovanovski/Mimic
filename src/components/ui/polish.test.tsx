import { act, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { ListSkeleton, ScreenSkeleton, Skeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { Sheet } from '@/components/ui/Sheet';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { expectAccessible } from '@/test/a11y';
import { renderWithTheme } from '@/test/render';

import '@/i18n';

let mockBottomInset = 0;
jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual('react-native-safe-area-context');
  return {
    ...actual,
    useSafeAreaInsets: () => ({ top: 0, left: 0, right: 0, bottom: mockBottomInset }),
  };
});

type Json = { type: string; props: Record<string, unknown>; children?: (Json | string)[] | null };
function findAll(node: Json | Json[] | null, type: string, out: Json[] = []): Json[] {
  if (!node) return out;
  if (Array.isArray(node)) {
    node.forEach((n) => findAll(n, type, out));
    return out;
  }
  if (node.type === type) out.push(node);
  for (const child of node.children ?? []) if (typeof child !== 'string') findAll(child, type, out);
  return out;
}
const flat = (style: unknown): Record<string, unknown> =>
  Object.assign({}, ...[style].flat(5).filter(Boolean));

/** KeyboardAvoidingView renders a View that listens to its own layout. */
const hasKeyboardAvoiding = (json: Json) =>
  findAll(json, 'View').some((v) => typeof v.props.onLayout === 'function');

beforeEach(() => {
  mockBottomInset = 0;
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
});
afterEach(() => jest.restoreAllMocks());

describe('Skeleton loaders', () => {
  it('a screen skeleton is announced as loading and has no unnamed controls', async () => {
    await renderWithTheme(<ScreenSkeleton />);
    expect(screen.getByLabelText('Loading…')).toBeTruthy();
    expect(screen.getByLabelText('Loading…').props.accessibilityRole).toBe('progressbar');
    expectAccessible();
  });

  it('a list skeleton shows three cards', async () => {
    await renderWithTheme(<ListSkeleton />);
    expect(screen.getByLabelText('Loading…')).toBeTruthy();
    expect(
      findAll(screen.toJSON() as never, 'View').filter((v) => flat(v.props.style).height === 96),
    ).toHaveLength(3);
  });

  it('the pulsing blocks are hidden from screen readers; reduced motion keeps them still', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    await renderWithTheme(<Skeleton height={40} />);
    await act(async () => {});
    const block = findAll(screen.toJSON() as never, 'View').find(
      (v) => flat(v.props.style).height === 40,
    )!;
    expect(block.props.accessibilityElementsHidden).toBe(true);
    expect(flat(block.props.style).opacity).toBe(1);
  });
});

describe('Empty state', () => {
  it('shows its text and action, and hides the decorative icon from screen readers', async () => {
    const onAction = jest.fn();
    await renderWithTheme(
      <EmptyState
        icon={{ ios: 'person.3.fill', android: 'group' }}
        title="No characters yet"
        message="Create one."
        actionLabel="Create"
        onAction={onAction}
      />,
    );
    expect(screen.getByText('No characters yet')).toBeTruthy();
    expect(screen.getByText('Create one.')).toBeTruthy();
    const hidden = findAll(screen.toJSON() as never, 'View').filter(
      (v) => v.props.accessibilityElementsHidden === true,
    );
    expect(hidden.length).toBeGreaterThanOrEqual(1);
    expectAccessible();
  });
});

describe('Sheet insets and keyboard', () => {
  it('clears the navigation bar at the bottom', async () => {
    mockBottomInset = 24;
    await renderWithTheme(
      <Sheet visible title="Move" onClose={() => {}}>
        <Text>Body</Text>
      </Sheet>,
    );
    const panels = findAll(screen.toJSON() as never, 'View').filter(
      (v) => flat(v.props.style).borderTopLeftRadius,
    );
    expect(flat(panels[0]!.props.style).paddingBottom).toBe(16 + 24);
  });

  it('without insets it keeps the normal padding, and moves up for the keyboard', async () => {
    await renderWithTheme(
      <Sheet visible title="Move" onClose={() => {}}>
        <Text>Body</Text>
      </Sheet>,
    );
    const panels = findAll(screen.toJSON() as never, 'View').filter(
      (v) => flat(v.props.style).borderTopLeftRadius,
    );
    expect(flat(panels[0]!.props.style).paddingBottom).toBe(16);
    expect(hasKeyboardAvoiding(screen.toJSON() as never)).toBe(true);
  });
});

describe('Screen', () => {
  it('lifts its content above the keyboard and keeps taps working while it is open', async () => {
    await renderWithTheme(
      <Screen>
        <Text>Form</Text>
      </Screen>,
    );
    const json = screen.toJSON() as never;
    expect(hasKeyboardAvoiding(json)).toBe(true);
    const scroll = findAll(json, 'RCTScrollView')[0];
    expect(scroll?.props.keyboardShouldPersistTaps).toBe('handled');
  });
});
