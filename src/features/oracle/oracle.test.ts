/** @jest-environment node */
import { createTestSrdDb } from '@/test/srd-db';

import { askRules } from './ask';
import { EVAL_QUESTIONS } from './eval-questions';
import { coverage, ftsExpression, parseQuestion, stem } from './query';
import { bestSentences, highlightParts } from './rank';

describe('question parsing', () => {
  it('stems words so forms of one word meet', () => {
    expect(stem('grappled')).toBe(stem('grappling'));
    expect(stem('grappled')).toBe(stem('grapple'));
    expect(stem('attacks')).toBe(stem('attack'));
    expect(stem('spells')).toBe(stem('spell'));
  });

  it('drops filler and keeps what the question is about', () => {
    const p = parseQuestion('How does grappling work?');
    expect(p.concepts.map((c) => c.forms[0])).toEqual(['grappling']);
  });

  it('spells out abbreviations and says so', () => {
    const p = parseQuestion('Can I make an AoO against a fleeing goblin?');
    expect(p.notes).toContain('aoo → opportunity attack');
    expect(p.concepts[0]!.forms).toEqual(['aoo', 'opportunity attack']);
    expect(ftsExpression(p, true)).toContain('"opportunity attack"');
  });

  it('understands multi-word slang', () => {
    const p = parseQuestion('how do death saves work');
    expect(p.concepts.some((c) => c.forms.includes('death saving throws'))).toBe(true);
  });

  it('hints at the kind of entry wanted', () => {
    expect(parseQuestion('Can I cast a spell while grappled?').kinds).toContain('spell');
    expect(parseQuestion('how does attunement work').kinds).toContain('magic-item');
  });

  it('builds a safe expression and nothing for an empty question', () => {
    expect(ftsExpression(parseQuestion('"; DROP TABLE x -- (fire)'), false)).not.toContain(';');
    expect(ftsExpression(parseQuestion('how do i'), true)).toBeNull();
    expect(ftsExpression(parseQuestion(''), true)).toBeNull();
  });

  it('measures how much of a question a text covers', () => {
    const p = parseQuestion('grappled creature speed');
    expect(coverage(p, 'A grappled creature has speed 0.')).toBeGreaterThan(0.9);
    expect(coverage(p, 'Nothing relevant here.')).toBe(0);
  });
});

describe('quoting', () => {
  const p = parseQuestion('opportunity attack reaction');
  const text =
    'Combat is fun. You can make an opportunity attack when a creature leaves your reach. ' +
    'Something unrelated happens here. The attack uses your reaction. Another filler line follows.';

  it('picks the sentences that cover the question, in order', () => {
    const s = bestSentences(p, text, 2);
    expect(s).toHaveLength(2);
    expect(s[0]).toMatch(/opportunity attack/);
    expect(s[1]).toMatch(/reaction/);
  });

  it('marks the matching words', () => {
    const parts = highlightParts(p, 'You use your reaction for the opportunity attack.');
    expect(parts.filter((x) => x.hit).map((x) => x.text)).toEqual([
      'reaction',
      'opportunity',
      'attack',
    ]);
    expect(parts.map((x) => x.text).join('')).toBe(
      'You use your reaction for the opportunity attack.',
    );
  });
});

describe('asking the rules', () => {
  const { db, close } = createTestSrdDb();
  afterAll(close);

  it('answers with a quote and where it came from', () => {
    const a = askRules(db, 'What does the prone condition do?');
    expect(a.status).toBe('answer');
    expect(a.best?.kind).toBe('condition');
    expect(a.best?.ref).toBe('prone');
    expect(a.best?.source).toBe('SRD 5.1');
    expect(a.best?.quote.length).toBeGreaterThan(20);
  });

  it('spells out an abbreviation', () => {
    const a = askRules(db, 'when can I do an AoO');
    expect(a.notes).toContain('aoo → opportunity attack');
    expect(a.best?.quote.toLowerCase()).toContain('opportunity attack');
  });

  it('says so when nothing matches, and never throws on odd input', () => {
    expect(askRules(db, 'zzzqqq blorptastic').status).toBe('none');
    expect(askRules(db, '').status).toBe('none');
    expect(askRules(db, '"""(( AND OR NOT *').status).toBeDefined();
  });

  it('leaves other books out unless asked', () => {
    const srdOnly = askRules(db, 'bear paws gloves grapple');
    expect([srdOnly.best, ...srdOnly.others].every((r) => r?.source === 'SRD 5.1')).toBe(true);
  });

  describe('evaluation set', () => {
    const outcomes = EVAL_QUESTIONS.map((e) => {
      const t0 = Date.now();
      const a = askRules(db, e.q, { more: 4 });
      const ms = Date.now() - t0;
      const keys = [a.best, ...a.others].filter(Boolean).map((r) => `${r!.kind}:${r!.ref}`);
      const rank = keys.findIndex((k) => e.answers.includes(k));
      return { q: e.q, rank, ms };
    });
    const recall = (n: number) =>
      outcomes.filter((o) => o.rank >= 0 && o.rank < n).length / outcomes.length;

    it('finds the right entry for most questions', () => {
      const mrr =
        outcomes.reduce((s, o) => s + (o.rank >= 0 ? 1 / (o.rank + 1) : 0), 0) / outcomes.length;
      const ms = outcomes.map((o) => o.ms).sort((a, b) => a - b);
      console.log(
        `oracle eval (${outcomes.length} questions): recall@1 ${recall(1).toFixed(2)}, @3 ${recall(3).toFixed(2)}, @5 ${recall(5).toFixed(2)}, MRR ${mrr.toFixed(2)}, median ${ms[Math.floor(ms.length / 2)]} ms, max ${ms[ms.length - 1]} ms\n` +
          outcomes
            .filter((o) => o.rank < 0 || o.rank > 0)
            .map((o) => `  rank ${o.rank}: ${o.q}`)
            .join('\n'),
      );
      expect(recall(5)).toBeGreaterThanOrEqual(0.9);
      expect(recall(1)).toBeGreaterThanOrEqual(0.7);
    });
  });
});
