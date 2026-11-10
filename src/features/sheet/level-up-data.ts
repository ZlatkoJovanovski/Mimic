import { getClassLevel, listSubclasses } from '@/db/srd/repos/classes';
import type { SrdDb } from '@/db/srd/repos/common';
import type { CharacterSnapshot } from '@/rules/character/types';
import type { AbilityKey } from '@/domain/enums';
import type { LevelUpInput } from '@/rules/level-up';

import { levelInfo, loadRulesLookups } from './rules-lookups';

/** Everything planLevelUp needs for gaining a level in `classIndex` (an existing class or a new one). */
export function loadLevelUpInput(
  db: SrdDb,
  snapshot: CharacterSnapshot,
  scores: Record<AbilityKey, number>,
  classIndex: string,
): LevelUpInput {
  const has = snapshot.classes.some((c) => c.classIndex === classIndex);
  const withTarget: CharacterSnapshot = has
    ? snapshot
    : {
        ...snapshot,
        classes: [...snapshot.classes, { classIndex, subclassIndex: null, level: 0, hpRolls: [] }],
      };
  const lookups = loadRulesLookups(db, withTarget);

  const current = snapshot.classes.find((c) => c.classIndex === classIndex)?.level ?? 0;
  const prev = current > 0 ? getClassLevel(db, classIndex, current) : undefined;
  const next = getClassLevel(db, classIndex, current + 1);

  return {
    classes: snapshot.classes,
    scores,
    classIndex,
    classInfo: lookups.classes,
    newLevelRow: next ? levelInfo(next) : null,
    previousLevelRow: prev ? levelInfo(prev) : null,
    subclassOptions: listSubclasses(db, classIndex).map((s) => s.index),
  };
}
