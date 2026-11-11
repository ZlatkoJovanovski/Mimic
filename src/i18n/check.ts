/**
 * Checks for the translation work: text that is not going through t(), keys that are used but
 * missing, and locale files that differ. Pure functions; scripts/i18n-check.ts reads the files.
 */
import ts from 'typescript';

/** Props whose string values are shown to people or read by screen readers. */
const TEXT_PROPS = new Set([
  'label',
  'title',
  'placeholder',
  'accessibilityLabel',
  'accessibilityHint',
  'message',
  'actionLabel',
  'subtitle',
  'text',
  'alt',
]);

export interface Finding {
  line: number;
  kind: 'text' | 'prop' | 'expression';
  text: string;
}

const hasWords = (s: string) => /[A-Za-z]{2,}/.test(s);

/** Text that is clearly not a sentence: dice like "d20" or "2d6", symbols, hex colours, units. */
function ignorable(s: string): boolean {
  const t = s.trim();
  if (!hasWords(t)) return true;
  return /^(\d*d\d+|d%|[A-Z]{1,3}|#[0-9a-f]{3,8})$/i.test(t);
}

/** Find user-visible English text in a .tsx file that does not go through t(). */
export function findHardcodedText(fileName: string, source: string): Finding[] {
  const sf = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const lines = source.split('\n');
  const findings: Finding[] = [];

  const ignoredLine = (line: number) =>
    /i18n-ignore/.test(lines[line - 1] ?? '') || /i18n-ignore/.test(lines[line - 2] ?? '');
  const add = (node: ts.Node, kind: Finding['kind'], text: string) => {
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
    if (!ignoredLine(line)) findings.push({ line, kind, text: text.trim().replace(/\s+/g, ' ') });
  };

  /** String pieces of an expression that would be shown as they are. */
  const literals = (expr: ts.Expression): string[] => {
    if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) return [expr.text];
    if (ts.isTemplateExpression(expr))
      return [
        expr.head.text,
        ...expr.templateSpans.flatMap((s) => [...literals(s.expression), s.literal.text]),
      ];
    if (ts.isConditionalExpression(expr))
      return [...literals(expr.whenTrue), ...literals(expr.whenFalse)];
    if (ts.isParenthesizedExpression(expr)) return literals(expr.expression);
    if (ts.isBinaryExpression(expr) && expr.operatorToken.kind === ts.SyntaxKind.PlusToken)
      return [...literals(expr.left), ...literals(expr.right)];
    return [];
  };

  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node)) {
      const text = node.getText(sf);
      if (!ignorable(text)) add(node, 'text', text);
    } else if (ts.isJsxAttribute(node) && node.initializer) {
      const name = node.name.getText(sf);
      if (TEXT_PROPS.has(name)) {
        const init = node.initializer;
        const pieces = ts.isStringLiteral(init)
          ? [init.text]
          : ts.isJsxExpression(init) && init.expression
            ? literals(init.expression)
            : [];
        for (const p of pieces) if (!ignorable(p)) add(node, 'prop', `${name}="${p}"`);
      }
    } else if (ts.isPropertyAssignment(node) && TEXT_PROPS.has(node.name.getText(sf))) {
      // { title: 'Armor class' } passed to a component or hook
      for (const p of literals(node.initializer)) {
        if (!ignorable(p)) add(node, 'prop', `${node.name.getText(sf)}: "${p}"`);
      }
    } else if (
      ts.isJsxExpression(node) &&
      node.expression &&
      (ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent))
    ) {
      // {cond ? 'Yes' : 'No'} shown as content
      for (const p of literals(node.expression)) if (!ignorable(p)) add(node, 'expression', p);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return findings;
}

/** Translation keys used as t('a.b') or t(`a.${x}`) (the latter as a prefix ending in "."). */
export function findUsedKeys(
  fileName: string,
  source: string,
): { exact: string[]; prefixes: string[] } {
  const sf = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const exact = new Set<string>();
  const prefixes = new Set<string>();
  const visit = (node: ts.Node) => {
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 't'
    ) {
      const arg = node.arguments[0];
      if (arg) {
        const walk = (e: ts.Expression) => {
          if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) exact.add(e.text);
          else if (ts.isTemplateExpression(e)) prefixes.add(e.head.text);
          else if (ts.isConditionalExpression(e)) {
            walk(e.whenTrue);
            walk(e.whenFalse);
          }
        };
        walk(arg);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return { exact: [...exact], prefixes: [...prefixes] };
}

export type Messages = { [key: string]: string | Messages };

/** All leaf keys of a message file, with plural suffixes folded into the base key. */
export function leafKeys(messages: Messages, prefix = ''): string[] {
  return Object.entries(messages).flatMap(([k, v]) =>
    typeof v === 'string' ? [`${prefix}${k}`] : leafKeys(v, `${prefix}${k}.`),
  );
}

const PLURAL = /_(zero|one|two|few|many|other)$/;
export const baseKey = (key: string): string => key.replace(PLURAL, '');

export interface LocaleDiff {
  missing: string[];
  extra: string[];
  /** Placeholders ({{x}}) that differ from the English text. */
  placeholders: string[];
}

const placeholders = (s: string) =>
  [...s.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]!).sort();

function flatten(messages: Messages, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(messages)) {
    if (typeof v === 'string') out[`${prefix}${k}`] = v;
    else Object.assign(out, flatten(v, `${prefix}${k}.`));
  }
  return out;
}

/** Compare a translation with the English file: same keys, same placeholders. */
export function compareLocales(en: Messages, other: Messages): LocaleDiff {
  const a = flatten(en);
  const b = flatten(other);
  const bases = (m: Record<string, string>) => new Set(Object.keys(m).map(baseKey));
  const aBases = bases(a);
  const bBases = bases(b);
  const mismatched: string[] = [];
  for (const [key, text] of Object.entries(b)) {
    const base = baseKey(key);
    // A plural form in the translation is compared with the matching English form, or the "other" one.
    const english = a[key] ?? a[`${base}_other`] ?? a[base];
    if (english !== undefined && placeholders(english).join() !== placeholders(text).join()) {
      // Plural forms may legitimately drop {{count}} in "one" ("one hit die"); allow only that.
      const onlyCount =
        PLURAL.test(key) &&
        placeholders(english)
          .filter((p) => p !== 'count')
          .join() ===
          placeholders(text)
            .filter((p) => p !== 'count')
            .join();
      if (!onlyCount) mismatched.push(key);
    }
  }
  return {
    missing: [...aBases].filter((k) => !bBases.has(k)).sort(),
    extra: [...bBases].filter((k) => !aBases.has(k)).sort(),
    placeholders: mismatched.sort(),
  };
}
