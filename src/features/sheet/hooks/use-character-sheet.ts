import { useQuery } from '@tanstack/react-query';

import { getSrdDb } from '@/db/srd/client';
import { getUserDb } from '@/db/user/client';
import { getAggregate, type CharacterAggregate } from '@/db/user/repos/characters';
import { characterKeys } from '@/features/characters/keys';
import { deriveCharacter } from '@/rules/character/derive';
import type { CharacterSnapshot, DerivedSheet } from '@/rules/character/types';
import { perf } from '@/lib/perf';
import { useSettings } from '@/stores/settings';

import { applyHomebrew, type GrantedFeature } from '../homebrew-items';
import { loadRulesLookups } from '../rules-lookups';
import { snapshotFromAggregate } from '../snapshot';

export interface SheetData {
  aggregate: CharacterAggregate;
  snapshot: CharacterSnapshot;
  sheet: DerivedSheet;
  raceName: string;
  /** "Fighter 3" or "Fighter 2 / Wizard 1". */
  classLine: string;
  /** Subclass names, in class order. */
  subclassNames: string[];
  /** Homebrew features given to this character. */
  homebrewFeatures: GrantedFeature[];
}

/**
 * Load a character and derive its whole sheet with the rules engine. The result is rebuilt whenever
 * any character data changes (mutations invalidate the shared character key).
 */
export function useCharacterSheet(id: string) {
  const encumbranceVariant = useSettings((s) => s.encumbranceVariant);
  const coinWeight = useSettings((s) => s.coinWeight);
  return useQuery<SheetData | null>({
    queryKey: [...characterKeys.detail(id), 'sheet', encumbranceVariant, coinWeight],
    queryFn: () => {
      const t0 = globalThis.performance?.now?.() ?? Date.now();
      const aggregate = getAggregate(getUserDb(), id);
      if (!aggregate) return null;
      const base = snapshotFromAggregate(aggregate, { encumbranceVariant, coinWeight });
      const lookups = loadRulesLookups(getSrdDb(), base);
      const { snapshot, features: homebrewFeatures } = applyHomebrew(getUserDb(), base, lookups);
      const sheet = deriveCharacter(snapshot, lookups);
      const data: SheetData = {
        aggregate,
        snapshot,
        sheet,
        raceName: snapshot.raceIndex ? (lookups.races.get(snapshot.raceIndex)?.name ?? '') : '',
        classLine: snapshot.classes
          .map((c) => `${lookups.classes.get(c.classIndex)?.name ?? c.classIndex} ${c.level}`)
          .join(' / '),
        subclassNames: snapshot.classes.flatMap((c) => (c.subclassIndex ? [c.subclassIndex] : [])),
        homebrewFeatures,
      };
      perf.record('sheet: load and derive', (globalThis.performance?.now?.() ?? Date.now()) - t0);
      return data;
    },
  });
}
