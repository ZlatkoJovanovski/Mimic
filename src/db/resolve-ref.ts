/**
 * Find the content a `ContentRef` points to: "srd:<index>" (bundled SRD and Open5e) or
 * "hb:<id>" (the user's homebrew). Anything that cannot be found, or is malformed, gives null.
 */
import { parseContentRef } from '@/domain/content-ref';
import type { HomebrewKind } from '@/domain/homebrew';

import { getCondition } from './srd/repos/conditions';
import type { SrdDb } from './srd/repos/common';
import { getEquipment } from './srd/repos/equipment';
import { getFeature } from './srd/repos/features';
import { getMagicItem } from './srd/repos/magic-items';
import { getMonster } from './srd/repos/monsters';
import { getSpell } from './srd/repos/spells';
import type { UserDb } from './user/repos/common';
import { getHomebrew } from './user/repos/homebrew';

export interface ResolvedContent {
  ref: string;
  source: 'srd' | 'hb';
  kind: HomebrewKind;
  name: string;
  /** The bundled row, or the homebrew entry's validated data. */
  data: Record<string, unknown>;
}

function resolveSrd(db: SrdDb, kind: HomebrewKind, index: string): ResolvedContent | null {
  const make = (row: { name: string } | undefined): ResolvedContent | null =>
    row
      ? {
          ref: `srd:${index}`,
          source: 'srd',
          kind,
          name: row.name,
          data: row as unknown as Record<string, unknown>,
        }
      : null;
  switch (kind) {
    case 'spell':
      return make(getSpell(db, index));
    case 'item':
      return make(getEquipment(db, index) ?? getMagicItem(db, index));
    case 'monster':
      return make(getMonster(db, index));
    case 'condition':
      return make(getCondition(db, index));
    case 'feature':
      return make(getFeature(db, index));
  }
}

export function resolveRef(
  dbs: { srd: SrdDb; user: UserDb },
  kind: HomebrewKind,
  ref: string | null | undefined,
): ResolvedContent | null {
  const parsed = ref ? parseContentRef(ref) : null;
  if (!parsed) return null;
  if (parsed.source === 'srd') return resolveSrd(dbs.srd, kind, parsed.id);

  const entry = getHomebrew(dbs.user, parsed.id);
  if (!entry || entry.kind !== kind) return null;
  return {
    ref,
    source: 'hb',
    kind,
    name: entry.name,
    data: entry.data as unknown as Record<string, unknown>,
  } as ResolvedContent;
}
