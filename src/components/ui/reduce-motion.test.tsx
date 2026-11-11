import { act, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Text as RNText } from 'react-native';

import { Sheet } from '@/components/ui/Sheet';
import { useReduceMotion } from '@/lib/use-reduce-motion';
import { renderWithTheme } from '@/test/render';

type Listener = (v: boolean) => void;
let listener: Listener | null = null;
const remove = jest.fn();

function mockMotion(initial: boolean) {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(initial);
  jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation(((
    _: string,
    l: Listener,
  ) => {
    listener = l;
    return { remove };
  }) as never);
}

function Probe() {
  return <RNText>{useReduceMotion() ? 'reduced' : 'full'}</RNText>;
}

afterEach(() => {
  jest.restoreAllMocks();
  listener = null;
  remove.mockClear();
});

describe('useReduceMotion', () => {
  it('starts as full motion and reads the system setting', async () => {
    mockMotion(true);
    await renderWithTheme(<Probe />);
    expect(await screen.findByText('reduced')).toBeTruthy();
  });

  it('follows changes and stops listening when unmounted', async () => {
    mockMotion(false);
    const view = await renderWithTheme(<Probe />);
    expect(await screen.findByText('full')).toBeTruthy();
    await act(async () => listener?.(true));
    expect(screen.getByText('reduced')).toBeTruthy();
    await view.unmount();
    expect(remove).toHaveBeenCalled();
  });
});

type Json = { type: string; props: Record<string, unknown>; children?: (Json | string)[] | null };

/** The first rendered node of a given host type. */
function find(node: Json | Json[] | null, type: string): Json | null {
  if (!node) return null;
  if (Array.isArray(node)) {
    for (const n of node) {
      const hit = find(n, type);
      if (hit) return hit;
    }
    return null;
  }
  if (node.type === type) return node;
  for (const child of node.children ?? []) {
    if (typeof child !== 'string') {
      const hit = find(child, type);
      if (hit) return hit;
    }
  }
  return null;
}

const sheet = () => (
  <Sheet visible title="T" onClose={() => {}}>
    {null}
  </Sheet>
);

describe('Sheet animation', () => {
  it('slides in normally', async () => {
    mockMotion(false);
    await renderWithTheme(sheet());
    await screen.findByText('T');
    expect(find(screen.toJSON() as Json, 'Modal')?.props.animationType).toBe('slide');
  });

  it('appears at once when motion is reduced', async () => {
    mockMotion(true);
    await renderWithTheme(sheet());
    await screen.findByText('T');
    await act(async () => {});
    expect(find(screen.toJSON() as Json, 'Modal')?.props.animationType).toBe('none');
  });
});
