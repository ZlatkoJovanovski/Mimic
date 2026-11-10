import type * as t from '@/db/srd/schema';

import type { Row } from './types';
import { arr, idx, joinDesc, rec, str, toJson } from './util';

/** Rule sections, linked to their parent rule chapter via the Rules file's `subsections`. */
export function normalizeRuleSections(sections: unknown[], rules: unknown[]): Row<typeof t.ruleSections>[] {
  const parentOf = new Map<string, string>();
  for (const r of rules) {
    const rule = rec(r);
    for (const s of arr(rule.subsections)) parentOf.set(idx(s), str(rule.index));
  }
  return sections.map((r) => {
    const o = rec(r);
    const index = str(o.index);
    return {
      index,
      name: str(o.name),
      source: 'srd-5.1',
      data: toJson(o),
      ruleIndex: parentOf.get(index) ?? null,
      desc: joinDesc(o.desc),
    };
  });
}
