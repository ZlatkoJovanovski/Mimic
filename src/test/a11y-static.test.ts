/** @jest-environment node */
import fs from 'fs';
import path from 'path';

const root = path.join(__dirname, '..');

function files(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return files(full);
    return /\.tsx$/.test(e.name) && !/\.test\.tsx$/.test(e.name) ? [full] : [];
  });
}

/** The text of a JSX opening tag starting at `start` (at the "<"), up to its closing ">". */
export function openingTag(source: string, start: number): string {
  let depth = 0;
  let quote: string | null = null;
  for (let i = start; i < source.length; i++) {
    const ch = source[i]!;
    if (quote) {
      if (ch === quote && source[i - 1] !== '\\') quote = null;
    } else if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
    } else if (ch === '{') depth++;
    else if (ch === '}') depth--;
    else if (ch === '>' && depth === 0) return source.slice(start, i + 1);
  }
  return source.slice(start);
}

const line = (source: string, index: number) => source.slice(0, index).split('\n').length;

function problems(tagName: string, requires: string[]): string[] {
  const out: string[] = [];
  for (const file of files(root)) {
    const source = fs.readFileSync(file, 'utf8');
    const re = new RegExp(`<${tagName}(?=[\\s>/])`, 'g');
    for (let m = re.exec(source); m; m = re.exec(source)) {
      const tag = openingTag(source, m.index);
      // A container that only swallows touches and is hidden from screen readers.
      if (tag.includes('accessible={false}')) continue;
      for (const prop of requires) {
        if (!new RegExp(`\\b${prop}\\b|\\{\\.\\.\\.`).test(tag)) {
          out.push(
            `${path.relative(root, file)}:${line(source, m.index)} <${tagName}> has no ${prop}`,
          );
        }
      }
    }
  }
  return out;
}

describe('accessibility rules for interactive elements', () => {
  it('every Pressable has a role', () => {
    expect(problems('Pressable', ['accessibilityRole'])).toEqual([]);
  });

  it('every TextInput has a label', () => {
    expect(problems('TextInput', ['accessibilityLabel'])).toEqual([]);
  });

  it('there are no TouchableOpacity or Switch elements without a label', () => {
    expect(problems('TouchableOpacity', ['accessibilityLabel', 'accessibilityRole'])).toEqual([]);
    expect(problems('Switch', ['accessibilityLabel'])).toEqual([]);
  });

  it('the scanner finds a missing role', () => {
    const tag = openingTag('<Pressable onPress={() => go(a > b)} style={{ flex: 1 }}>', 0);
    expect(tag).toBe('<Pressable onPress={() => go(a > b)} style={{ flex: 1 }}>');
    expect(/\baccessibilityRole\b/.test(tag)).toBe(false);
  });
});
