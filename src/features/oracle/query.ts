/**
 * Turns a question in everyday words into what to look for in the rules: the meaningful words
 * (stemmed), abbreviations and slang spelled out the way the SRD says them, and hints about what
 * kind of entry is wanted. Pure.
 */
import { GENERIC, KIND_HINTS, KIND_ONLY, STOPWORDS, SYNONYMS } from './synonyms';

/** One thing the question is about, with every way the rules might word it. */
export interface Concept {
  /** The concept's stem (or the stems of its first phrase); used to see what a passage covers. */
  key: string;
  /** Words or phrases to search for, lowercase. The first is what the user typed. */
  forms: string[];
  /** 1 for a specific word, less for common rules words such as "spell". */
  weight: number;
}

export interface ParsedQuestion {
  text: string;
  concepts: Concept[];
  /** Entry kinds the wording points to ("cast" suggests spells). */
  kinds: string[];
  /** Abbreviations and slang that were spelled out, for showing to the user. */
  notes: string[];
}

/** A light English stemmer: enough that grappled, grappling and grapple meet. */
export function stem(word: string): string {
  let w = word.toLowerCase().replace(/[’']s$/, '');
  if (w.length < 4) return w;
  if (w.endsWith('ies') && w.length > 4) w = `${w.slice(0, -3)}y`;
  else if (w.endsWith('ing') && w.length > 5) w = w.slice(0, -3);
  else if (w.endsWith('ed') && w.length > 4) w = w.slice(0, -2);
  else if (w.endsWith('es') && w.length > 4 && /(s|x|z|ch|sh)es$/.test(w)) w = w.slice(0, -2);
  else if (w.endsWith('s') && !w.endsWith('ss') && w.length > 3) w = w.slice(0, -1);
  if (w.endsWith('e') && w.length > 3) w = w.slice(0, -1);
  if (/([^aeiou])\1$/.test(w) && w.length > 4 && !/(ll|ss|zz)$/.test(w)) w = w.slice(0, -1);
  return w;
}

/** Lowercase words of a text (letters, digits, inner apostrophes and hyphens). */
export function words(text: string): string[] {
  return (
    text
      .toLowerCase()
      .normalize('NFKC')
      .match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu) ?? []
  );
}

const phraseKey = (phrase: string) => words(phrase).map(stem).join(' ');

/** The longest synonym phrase that starts at `i` (up to 4 words), or null. */
function synonymAt(tokens: string[], i: number): { key: string; len: number } | null {
  for (let len = Math.min(4, tokens.length - i); len >= 1; len--) {
    const key = tokens.slice(i, i + len).join(' ');
    if (SYNONYMS[key]) return { key, len };
  }
  return null;
}

export function parseQuestion(raw: string): ParsedQuestion {
  const tokens = words(raw).slice(0, 40);
  const concepts: Concept[] = [];
  const notes: string[] = [];
  const kinds = new Set<string>();
  const seen = new Set<string>();
  const kindWords: string[] = [];

  const add = (c: Concept) => {
    if (seen.has(c.key)) return;
    seen.add(c.key);
    concepts.push(c);
  };

  for (let i = 0; i < tokens.length;) {
    const syn = synonymAt(tokens, i);
    if (syn) {
      const expansions = SYNONYMS[syn.key]!;
      const typed = tokens.slice(i, i + syn.len).join(' ');
      const forms = [typed, ...expansions.map((e) => e.toLowerCase())];
      // Spelled-out forms are what the rules say; the typed word still counts.
      add({ key: phraseKey(expansions[0]!), forms: [...new Set(forms)], weight: 1 });
      if (typed !== expansions[0]!.toLowerCase()) notes.push(`${typed} → ${expansions[0]}`);
      i += syn.len;
      continue;
    }
    const word = tokens[i]!;
    i++;
    if (STOPWORDS.has(word) || word.length < 2 || /^\d+$/.test(word)) continue;
    const key = stem(word);
    for (const [hint, kind] of KIND_HINTS) if (key.startsWith(hint)) kinds.add(kind);
    if (KIND_ONLY.has(word)) {
      kindWords.push(word);
      continue;
    }
    add({ key, forms: [word], weight: GENERIC.has(key) || GENERIC.has(word) ? 0.35 : 1 });
  }
  // "What is a feat?": nothing but kind words, so search for them after all.
  if (concepts.length === 0)
    for (const w of kindWords) add({ key: stem(w), forms: [w], weight: 1 });
  return { text: raw.trim(), concepts, kinds: [...kinds], notes };
}

const quote = (form: string) => `"${form.replace(/"/g, '')}"`;

/**
 * An FTS5 expression for the question. `all` needs every concept (precise); otherwise any concept
 * will do (the ranking sorts out which passages cover the most). Null when nothing searchable.
 */
export function ftsExpression(parsed: ParsedQuestion, all: boolean): string | null {
  const groups = parsed.concepts
    .map((c) => c.forms.filter((f) => /[\p{L}\p{N}]/u.test(f)).map(quote))
    .filter((g) => g.length > 0)
    .map((g) => (g.length === 1 ? g[0]! : `(${g.join(' OR ')})`));
  if (groups.length === 0) return null;
  return groups.join(all ? ' AND ' : ' OR ');
}

/** What fraction (by weight) of the concepts a text mentions, in any of their forms. */
export function coverage(parsed: ParsedQuestion, text: string): number {
  const total = parsed.concepts.reduce((s, c) => s + c.weight, 0);
  if (total === 0) return 0;
  const stems = words(text).map(stem);
  const joined = ` ${stems.join(' ')} `;
  let got = 0;
  for (const c of parsed.concepts) {
    const hit = c.forms.some((f) => {
      const k = phraseKey(f);
      return k !== '' && (k.includes(' ') ? joined.includes(` ${k} `) : stems.includes(k));
    });
    if (hit) got += c.weight;
  }
  return got / total;
}
