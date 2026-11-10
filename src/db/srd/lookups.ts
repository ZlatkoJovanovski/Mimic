import { getClasses, getSubclasses, type SrdClass, type Subclass } from './repos/classes';
import { getConditions, type Condition } from './repos/conditions';
import { toIndex, type SrdDb } from './repos/common';
import { getManyEquipment, type Equipment } from './repos/equipment';
import { getFeatures, type Feature } from './repos/features';
import { getManyMagicItems, type MagicItem } from './repos/magic-items';
import { getSpells, type Spell } from './repos/spells';

/** SRD records a sheet needs, requested by index (a leading `srd:` is accepted). */
export interface LookupRequest {
  classes?: string[];
  subclasses?: string[];
  spells?: string[];
  equipment?: string[];
  magicItems?: string[];
  features?: string[];
  conditions?: string[];
}

export interface SrdLookups {
  classes: Map<string, SrdClass>;
  subclasses: Map<string, Subclass>;
  spells: Map<string, Spell>;
  equipment: Map<string, Equipment>;
  magicItems: Map<string, MagicItem>;
  features: Map<string, Feature>;
  conditions: Map<string, Condition>;
}

const toMap = <T extends { index: string }>(rows: T[]): Map<string, T> =>
  new Map(rows.map((r) => [r.index, r]));

const unique = (xs: string[] | undefined): string[] => [...new Set((xs ?? []).map(toIndex))];

/**
 * Batch-load referenced SRD records into Maps keyed by index. Unknown indexes are simply absent,
 * so callers can show an "Unknown SRD item" placeholder instead of crashing after a content update.
 */
export function loadLookups(db: SrdDb, req: LookupRequest): SrdLookups {
  return {
    classes: toMap(getClasses(db, unique(req.classes))),
    subclasses: toMap(getSubclasses(db, unique(req.subclasses))),
    spells: toMap(getSpells(db, unique(req.spells))),
    equipment: toMap(getManyEquipment(db, unique(req.equipment))),
    magicItems: toMap(getManyMagicItems(db, unique(req.magicItems))),
    features: toMap(getFeatures(db, unique(req.features))),
    conditions: toMap(getConditions(db, unique(req.conditions))),
  };
}
