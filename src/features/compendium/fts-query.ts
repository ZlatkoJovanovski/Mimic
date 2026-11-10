/**
 * Turn raw user input into a safe FTS5 MATCH expression. Pure.
 *
 * Every token is quoted and given a prefix star, and tokens are ANDed: `fire ball` becomes
 * `"fire"* AND "ball"*`. Operators, quotes, parentheses and column filters typed by the user are
 * dropped, so no input can produce an FTS syntax error or change the query's meaning.
 */
export const MAX_TOKENS = 8;
export const MAX_TOKEN_LENGTH = 40;

/** Words and numbers in any script; everything else (quotes, operators, punctuation) is a separator. */
export function tokenize(input: string): string[] {
  const tokens = input.normalize('NFKC').match(/[\p{L}\p{N}]+/gu) ?? [];
  return tokens.slice(0, MAX_TOKENS).map((t) => t.slice(0, MAX_TOKEN_LENGTH));
}

/** Returns null when there is nothing searchable. */
export function buildFtsQuery(input: string): string | null {
  const tokens = tokenize(input);
  if (tokens.length === 0) return null;
  return tokens.map((t) => `"${t}"*`).join(' AND ');
}

/**
 * The query as plain lowercase words ("Magic  Missile!" -> "magic missile"), used to rank
 * exact and prefix name matches above body-only matches.
 */
export const normalizeForRank = (input: string): string => tokenize(input).join(' ').toLowerCase();

/** Highlight markers used in snippets (control characters that cannot occur in content). */
export const HIT_START = '\u0002';
export const HIT_END = '\u0003';

export interface HighlightPart {
  text: string;
  hit: boolean;
}

/** Split a snippet produced with HIT_START/HIT_END into plain and highlighted parts. */
export function splitHighlights(snippet: string): HighlightPart[] {
  const parts: HighlightPart[] = [];
  let rest = snippet;
  while (rest.length > 0) {
    const start = rest.indexOf(HIT_START);
    if (start === -1) {
      parts.push({ text: rest, hit: false });
      break;
    }
    if (start > 0) parts.push({ text: rest.slice(0, start), hit: false });
    const end = rest.indexOf(HIT_END, start + 1);
    if (end === -1) {
      parts.push({ text: rest.slice(start + 1), hit: false });
      break;
    }
    parts.push({ text: rest.slice(start + 1, end), hit: true });
    rest = rest.slice(end + 1);
  }
  return parts.filter((p) => p.text !== '');
}
