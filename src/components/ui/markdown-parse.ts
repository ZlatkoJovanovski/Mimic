/**
 * Markdown-lite parser for SRD text. Pure: no React.
 * Supports paragraphs, `#`/`##`/`###` headings, `-` lists, pipe tables and `**bold**`, `*italic*`,
 * `***both***` (nested emphasis allowed). Anything else is shown as plain text.
 */
export interface Span {
  text: string;
  bold?: boolean;
  italic?: boolean;
}

export type Block =
  | { type: 'heading'; level: 1 | 2 | 3; spans: Span[] }
  | { type: 'paragraph'; spans: Span[] }
  | { type: 'list'; items: Span[][] }
  | { type: 'table'; header: Span[][]; rows: Span[][][] };

interface Style {
  bold: boolean;
  italic: boolean;
}

function push(out: Span[], text: string, style: Style) {
  if (text === '') return;
  const last = out[out.length - 1];
  const bold = style.bold || undefined;
  const italic = style.italic || undefined;
  if (last && last.bold === bold && last.italic === italic) last.text += text;
  else out.push({ text, ...(bold && { bold }), ...(italic && { italic }) });
}

const MARKERS: { marker: string; bold: boolean; italic: boolean }[] = [
  { marker: '***', bold: true, italic: true },
  { marker: '**', bold: true, italic: false },
  { marker: '*', bold: false, italic: true },
];

/** Parse inline emphasis. Unmatched markers are kept as literal text. */
export function parseInline(text: string, base: Style = { bold: false, italic: false }): Span[] {
  const out: Span[] = [];
  let i = 0;
  let literal = '';
  const flush = () => {
    push(out, literal, base);
    literal = '';
  };
  while (i < text.length) {
    let matched = false;
    for (const m of MARKERS) {
      if (!text.startsWith(m.marker, i)) continue;
      const close = text.indexOf(m.marker, i + m.marker.length);
      // Need a closer and non-empty content that does not start or end with whitespace.
      if (close <= i + m.marker.length) continue;
      const inner = text.slice(i + m.marker.length, close);
      if (/^\s|\s$/.test(inner)) continue;
      flush();
      for (const span of parseInline(inner, {
        bold: base.bold || m.bold,
        italic: base.italic || m.italic,
      })) {
        push(out, span.text, { bold: !!span.bold, italic: !!span.italic });
      }
      i = close + m.marker.length;
      matched = true;
      break;
    }
    if (!matched) {
      literal += text[i];
      i += 1;
    }
  }
  flush();
  return out;
}

const isTableRow = (line: string) => /^\s*\|.*\|\s*$/.test(line);
const isSeparator = (line: string) => /^\s*\|?(\s*:?-{2,}:?\s*\|)+\s*:?-*:?\s*$/.test(line);
const splitRow = (line: string): string[] =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((c) => c.trim());

export function parseMarkdown(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  let para: string[] = [];
  let list: string[] | null = null;

  const flushPara = () => {
    if (para.length) {
      blocks.push({ type: 'paragraph', spans: parseInline(para.join(' ').trim()) });
      para = [];
    }
  };
  const flushList = () => {
    if (list) {
      blocks.push({ type: 'list', items: list.map((l) => parseInline(l)) });
      list = null;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (line.trim() === '') {
      flushPara();
      flushList();
      continue;
    }

    const heading = /^(#{1,3})\s+(.*?)\s*#*\s*$/.exec(line);
    if (heading) {
      flushPara();
      flushList();
      blocks.push({
        type: 'heading',
        level: heading[1]!.length as 1 | 2 | 3,
        spans: parseInline(heading[2]!),
      });
      continue;
    }

    if (isTableRow(line) && i + 1 < lines.length && isSeparator(lines[i + 1]!)) {
      flushPara();
      flushList();
      const header = splitRow(line).map((c) => parseInline(c));
      const rows: Span[][][] = [];
      i += 2;
      while (i < lines.length && isTableRow(lines[i]!)) {
        rows.push(splitRow(lines[i]!).map((c) => parseInline(c)));
        i += 1;
      }
      i -= 1;
      blocks.push({ type: 'table', header, rows });
      continue;
    }

    const item = /^\s*[-*]\s+(.*)$/.exec(line);
    if (item) {
      flushPara();
      list ??= [];
      list.push(item[1]!);
      continue;
    }

    flushList();
    para.push(line.trim());
  }
  flushPara();
  flushList();
  return blocks;
}
