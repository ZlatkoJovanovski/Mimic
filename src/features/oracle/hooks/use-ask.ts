import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { getSrdDb } from '@/db/srd/client';
import { perf } from '@/lib/perf';

import { askRules, type OracleAnswer } from '../ask';

/** Looks the question up in the rules. Runs once per submitted question, not on every keystroke. */
export function useAsk(question: string, otherBooks: boolean) {
  const q = question.trim();
  return useQuery<OracleAnswer>({
    queryKey: ['oracle', q, otherBooks],
    enabled: q.length > 0,
    placeholderData: keepPreviousData,
    staleTime: Infinity,
    queryFn: () => perf.time('oracle.ask', () => askRules(getSrdDb(), q, { otherBooks })),
  });
}
