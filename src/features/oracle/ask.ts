/**
 * The rules oracle: answers a question by finding the passages of the SRD that say the most about
 * it and quoting them. It never writes an answer of its own, so what it shows is always the rules
 * text, with where it came from. Search only: no language model.
 */
import { searchPassages, type PassageHit } from '@/db/srd/passages';
import type { SrdDb } from '@/db/srd/repos/common';
import { searchSrd } from '@/db/srd/search';
import { sourceLabel } from '@/features/settings/legal';

import { ftsExpression, parseQuestion, type ParsedQuestion } from './query';
import { bestSentences, highlightParts, rankPassages, type Part, type Ranked } from './rank';

export interface OracleResult {
  kind: string;
  ref: string;
  /** Where it comes from, readable: "SRD 5.1" or a book's name. */
  source: string;
  name: string;
  /** The quoted sentences. */
  quote: string;
  /** The same, with the words that matched the question marked. */
  parts: Part[];
  /** 0 to 1: how much of the question the passage covers. */
  coverage: number;
}

export interface OracleAnswer {
  question: string;
  /** Abbreviations that were spelled out ("aoo → opportunity attack"). */
  notes: string[];
  /** answer: a good match; partial: only some of the question was found; none: nothing. */
  status: 'answer' | 'partial' | 'none';
  best: OracleResult | null;
  others: OracleResult[];
  /** Entries whose names are close to the question, for when nothing answers it. */
  suggestions: { kind: string; ref: string; name: string }[];
}

export interface AskOptions {
  otherBooks?: boolean;
  /** How many further results to return after the best one. */
  more?: number;
}

/** A passage this good (by coverage) counts as an answer. */
export const ANSWER_COVERAGE = 0.6;

const sourceOf = (row: PassageHit) =>
  row.source === 'srd' ? sourceLabel('srd-5.1') : sourceLabel(row.ref.split(':')[0]!);

function toResult(parsed: ParsedQuestion, r: Ranked): OracleResult {
  const sentences = bestSentences(parsed, r.row.body, 3);
  const quote = sentences.join(' ');
  return {
    kind: r.row.kind,
    ref: r.row.ref,
    source: sourceOf(r.row),
    name: r.row.name,
    quote,
    parts: highlightParts(parsed, quote),
    coverage: r.coverage,
  };
}

export function askRules(db: SrdDb, question: string, opts: AskOptions = {}): OracleAnswer {
  const parsed = parseQuestion(question);
  const empty: OracleAnswer = {
    question: parsed.text,
    notes: parsed.notes,
    status: 'none',
    best: null,
    others: [],
    suggestions: [],
  };
  const exact = ftsExpression(parsed, true);
  if (!exact) return empty;

  // Precise first (every concept); if that finds little, any concept will do.
  let rows = searchPassages(db, exact, { limit: 50, otherBooks: opts.otherBooks });
  if (new Set(rows.map((r) => `${r.kind}:${r.ref}`)).size < 5) {
    const loose = ftsExpression(parsed, false);
    if (loose && loose !== exact)
      rows = [...rows, ...searchPassages(db, loose, { limit: 80, otherBooks: opts.otherBooks })];
  }
  const ranked = rankPassages(parsed, rows);
  const top = ranked[0];

  // What to suggest when nothing answers it: entries named like the main words.
  const mainWords = parsed.concepts
    .filter((c) => c.weight === 1)
    .slice(0, 2)
    .map((c) => c.forms[c.forms.length - 1]!);
  const suggestions = () =>
    mainWords.length === 0
      ? []
      : searchSrd(db, mainWords.join(' '), { limit: 5 })
          .filter((h) => h.source === 'srd')
          .map((h) => ({ kind: h.kind, ref: h.ref, name: h.name }));

  if (!top || top.coverage === 0) return { ...empty, suggestions: suggestions() };

  const status = top.coverage >= ANSWER_COVERAGE ? 'answer' : 'partial';
  return {
    question: parsed.text,
    notes: parsed.notes,
    status,
    best: toResult(parsed, top),
    others: ranked.slice(1, 1 + (opts.more ?? 5)).map((r) => toResult(parsed, r)),
    suggestions: status === 'answer' ? [] : suggestions(),
  };
}
