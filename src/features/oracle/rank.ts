/**
 * Ranking and quoting for the rules oracle: which retrieved passages answer the question best, and
 * which sentences of the best one to show. Pure.
 */
import { splitSentences } from '@/data/srd-normalize/passages';

import { coverage, stem, words, type ParsedQuestion } from './query';
import { STOPWORDS } from './synonyms';

export interface PassageRow {
  kind: string;
  ref: string;
  source: 'srd' | 'open5e';
  part: number;
  name: string;
  body: string;
  /** bm25 from the full-text search: lower is better. */
  rank: number;
}

export interface Ranked {
  row: PassageRow;
  coverage: number;
  score: number;
}

const conceptStems = (parsed: ParsedQuestion) =>
  new Set(parsed.concepts.flatMap((c) => c.forms.flatMap((f) => words(f).map(stem))));

/** The entry's name is made only of words the question used ("Stunned", "Cure Wounds"). */
function titleIsQuestion(parsed: ParsedQuestion, name: string): boolean {
  const own = words(name).filter((w) => !STOPWORDS.has(w));
  if (own.length === 0) return false;
  const have = conceptStems(parsed);
  return own.every((w) => have.has(stem(w)));
}

/** The text opens with one of the question's words, as a section heading does ("Initiative ..."). */
function bodyStartsWithConcept(parsed: ParsedQuestion, body: string): boolean {
  const have = conceptStems(parsed);
  return words(body)
    .slice(0, 3)
    .some((w) => have.has(stem(w)));
}

/** Kinds that usually answer "how does ... work" questions. */
const RULE_KINDS = new Set(['rule', 'condition']);

/**
 * Order passages by how well they answer: how much of the question they cover, a name match, the
 * kind of entry the wording points to, and the search rank. One passage per entry.
 */
export function rankPassages(parsed: ParsedQuestion, rows: PassageRow[]): Ranked[] {
  const best = new Map<string, Ranked>();
  for (const row of rows) {
    const cov = coverage(parsed, `${row.name} ${row.body}`);
    const nameCov = coverage(parsed, row.name);
    const exactTitle = titleIsQuestion(parsed, row.name) ? 6 : 0;
    const startsWith = bodyStartsWithConcept(parsed, row.body) ? 1.5 : 0;
    const kindBoost = parsed.kinds.includes(row.kind) ? 2 : RULE_KINDS.has(row.kind) ? 0.8 : 0;
    const otherBook = row.source === 'open5e' ? -1 : 0;
    // Magic items mention rules words in passing; they only answer when the question is about items.
    const itemPenalty =
      row.kind === 'magic-item' && !parsed.kinds.includes('magic-item') ? -1.2 : 0;
    const score =
      cov * 10 +
      nameCov * 5 +
      exactTitle +
      startsWith +
      kindBoost +
      otherBook +
      itemPenalty +
      Math.min(Math.max(-row.rank, 0), 25) * 0.2;
    const key = `${row.kind}:${row.ref}`;
    const hit = best.get(key);
    if (!hit || score > hit.score) best.set(key, { row, coverage: cov, score });
  }
  return [...best.values()].sort((a, b) => b.score - a.score);
}

/** The sentences of a passage that say the most about the question, in their original order. */
export function bestSentences(parsed: ParsedQuestion, text: string, max = 3): string[] {
  const sentences = splitSentences(text);
  if (sentences.length <= max) return sentences;
  const scored = sentences.map((s, i) => ({ s, i, c: coverage(parsed, s) }));
  const top = [...scored].sort((a, b) => b.c - a.c || a.i - b.i);
  const chosen = new Set<number>();
  for (const t of top) {
    if (chosen.size >= max) break;
    if (t.c === 0 && chosen.size > 0) break;
    chosen.add(t.i);
    // A sentence that opens a thought usually needs the one after it.
    if (chosen.size < max && t.s.endsWith(':') && t.i + 1 < sentences.length) chosen.add(t.i + 1);
  }
  return [...chosen].sort((a, b) => a - b).map((i) => sentences[i]!);
}

export interface Part {
  text: string;
  hit: boolean;
}

/** Split text into parts, marking the words that match the question's concepts. */
export function highlightParts(parsed: ParsedQuestion, text: string): Part[] {
  const keys = new Set(parsed.concepts.flatMap((c) => c.forms.flatMap((f) => words(f).map(stem))));
  const parts: Part[] = [];
  let last = 0;
  for (const m of text.matchAll(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu)) {
    const hit = keys.has(stem(m[0]));
    if (!hit) continue;
    if (m.index! > last) parts.push({ text: text.slice(last, m.index), hit: false });
    parts.push({ text: m[0], hit: true });
    last = m.index! + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), hit: false });
  return parts;
}
