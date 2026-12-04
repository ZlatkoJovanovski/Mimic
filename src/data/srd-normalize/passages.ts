import type { SearchRow } from './search-text';

/** One chunk of an entry's text, for answering questions with a quote. */
export interface PassageRow {
  kind: string;
  ref: string;
  /** "srd" for the SRD 5.1, "open5e" for the other open-licensed books. */
  source: 'srd' | 'open5e';
  /** Which chunk of the entry this is, from 0. */
  part: number;
  name: string;
  body: string;
}

/** The kinds that hold rules text worth quoting. Monsters and equipment names are not. */
export const PASSAGE_KINDS = ['rule', 'condition', 'spell', 'magic-item', 'feature', 'trait', 'feat'];

/** Longest chunk, in characters; a chunk never ends in the middle of a sentence. */
export const PASSAGE_CHARS = 650;

/** Sentences of a plain-text passage. */
export function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"“(])/)
    .filter((s) => s.length > 0);
}

/** Cut text into chunks of about `max` characters on sentence ends (very long sentences on words). */
export function chunkText(text: string, max = PASSAGE_CHARS): string[] {
  const chunks: string[] = [];
  let current = '';
  const push = () => {
    if (current.trim()) chunks.push(current.trim());
    current = '';
  };
  for (const sentence of splitSentences(text)) {
    if (sentence.length > max * 1.6) {
      push();
      let piece = '';
      for (const word of sentence.split(' ')) {
        if (piece.length + word.length + 1 > max) {
          chunks.push(piece.trim());
          piece = '';
        }
        piece += `${word} `;
      }
      current = piece;
      continue;
    }
    if (current.length + sentence.length + 1 > max) push();
    current += `${sentence} `;
  }
  push();
  return chunks;
}

/** Passages for the question index: entries of the quotable kinds, in chunks. */
export function toPassages(rows: SearchRow[], max = PASSAGE_CHARS): PassageRow[] {
  const out: PassageRow[] = [];
  for (const r of rows) {
    if (!PASSAGE_KINDS.includes(r.kind) || r.body.trim() === '') continue;
    const source = r.ref.includes(':') ? 'open5e' : 'srd';
    chunkText(r.body, max).forEach((body, part) =>
      out.push({ kind: r.kind, ref: r.ref, source, part, name: r.name, body }),
    );
  }
  return out;
}
