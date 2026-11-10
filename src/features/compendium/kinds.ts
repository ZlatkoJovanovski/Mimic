/** The categories of the compendium and how search hits map to them. Pure. */
export type CompendiumKind =
  | 'spells'
  | 'monsters'
  | 'equipment'
  | 'magic-items'
  | 'classes'
  | 'races'
  | 'conditions'
  | 'rules'
  | 'feats'
  | 'features';

export interface KindInfo {
  kind: CompendiumKind;
  /** The `kind` value used in the srd_search table. */
  searchKind: string;
  /** Material symbol (Android) and SF symbol (iOS) for the category tile. */
  icon: { android: string; ios: string };
}

export const KINDS: KindInfo[] = [
  { kind: 'spells', searchKind: 'spell', icon: { android: 'auto_fix_high', ios: 'sparkles' } },
  { kind: 'monsters', searchKind: 'monster', icon: { android: 'pets', ios: 'pawprint.fill' } },
  { kind: 'equipment', searchKind: 'equipment', icon: { android: 'shield', ios: 'shield.fill' } },
  {
    kind: 'magic-items',
    searchKind: 'magic-item',
    icon: { android: 'diamond', ios: 'diamond.fill' },
  },
  { kind: 'classes', searchKind: 'class', icon: { android: 'school', ios: 'graduationcap.fill' } },
  { kind: 'races', searchKind: 'race', icon: { android: 'groups', ios: 'person.2.fill' } },
  {
    kind: 'conditions',
    searchKind: 'condition',
    icon: { android: 'healing', ios: 'cross.case.fill' },
  },
  { kind: 'rules', searchKind: 'rule', icon: { android: 'gavel', ios: 'book.closed.fill' } },
  { kind: 'feats', searchKind: 'feat', icon: { android: 'star', ios: 'star.fill' } },
  { kind: 'features', searchKind: 'feature', icon: { android: 'bolt', ios: 'bolt.fill' } },
];

const bySearchKind = new Map(KINDS.map((k) => [k.searchKind, k.kind]));

export const isCompendiumKind = (v: string): v is CompendiumKind => KINDS.some((k) => k.kind === v);

/** Search-hit kinds shown in results (traits are folded into races and not listed separately). */
export const SEARCHABLE_KINDS = KINDS.map((k) => k.searchKind);

/** Route for a search hit, or null when the hit has no detail screen. */
export function hrefForHit(hit: {
  kind: string;
  ref: string;
  source: 'srd' | 'hb';
}): string | null {
  if (hit.source === 'hb') return null; // homebrew detail screens arrive with the homebrew editor
  const kind = bySearchKind.get(hit.kind);
  return kind ? hrefForEntity(kind, hit.ref) : null;
}

export const hrefForEntity = (kind: CompendiumKind, ref: string): string =>
  `/compendium/${kind}/${encodeURIComponent(ref)}`;
