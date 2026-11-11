/**
 * Runtime accessibility check for rendered screens: every control that a screen reader can
 * focus must have a name (a label, or text inside it) and a role.
 */
import { screen } from '@testing-library/react-native';

interface Json {
  type: string;
  props: Record<string, unknown>;
  children?: (Json | string)[] | null;
}

const ROLES = new Set([
  'button',
  'link',
  'checkbox',
  'radio',
  'switch',
  'tab',
  'adjustable',
  'search',
  'menuitem',
]);

function textOf(node: Json | string): string {
  if (typeof node === 'string') return node;
  if (node.props.accessibilityElementsHidden === true) return '';
  return (node.children ?? []).map(textOf).join(' ');
}

const hidden = (n: Json) =>
  n.props.accessibilityElementsHidden === true ||
  n.props.importantForAccessibility === 'no-hide-descendants';

export interface A11yProblem {
  problem: string;
  where: string;
}

/** Controls without a name or role in a rendered tree. */
export function findA11yProblems(root: Json | Json[] | null): A11yProblem[] {
  const problems: A11yProblem[] = [];
  const visit = (node: Json | string, path: string) => {
    if (typeof node === 'string') return;
    if (hidden(node)) return;
    const p = node.props;
    const role = p.accessibilityRole as string | undefined;
    const label = (p.accessibilityLabel ?? p['aria-label']) as string | undefined;
    const name = (label ?? '').trim() || textOf(node).trim();
    const here = `${path}/${node.type}${role ? `[${role}]` : ''}`;

    if (node.type === 'TextInput') {
      if (!(label ?? '').trim())
        problems.push({ problem: 'text field without a label', where: here });
    } else if (role && ROLES.has(role) && p.accessible !== false) {
      if (!name) problems.push({ problem: `${role} without a name`, where: here });
    } else if (typeof p.onClick === 'function' && p.accessible !== false && !role) {
      problems.push({ problem: 'pressable without a role', where: here });
    }
    for (const child of node.children ?? []) visit(child, here);
  };
  for (const n of Array.isArray(root) ? root : root ? [root] : []) visit(n, '');
  return problems;
}

/** Assert that the screen currently rendered has no unnamed controls. */
export function expectAccessible(): void {
  const problems = findA11yProblems(screen.toJSON() as unknown as Json | Json[] | null);
  expect(problems).toEqual([]);
}
