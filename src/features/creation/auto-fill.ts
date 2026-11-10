/** Quick mode: fill every choice with sensible defaults from just a name, race and class. Pure. */
import { abilityPriority, needsSubclassAtLevel1, quickAbilities } from '@/rules/quick-build';

import { autoPick } from './choices';
import type { ClassCreationData, CreationDraft, RaceCreationData } from './draft';

export function quickFill(
  draft: CreationDraft,
  cls: ClassCreationData,
  race: RaceCreationData,
): CreationDraft {
  const choices: Record<string, string[]> = {};
  const taken = new Set<string>(); // proficiencies already chosen, so skills never repeat
  const priority = abilityPriority(cls.index);

  // Racial ability picks go to the class's highest priorities.
  if (race.abilityBonusChoice) {
    choices[race.abilityBonusChoice.id] = autoPick(race.abilityBonusChoice, new Set(), priority);
  }
  if (race.languageChoice) choices[race.languageChoice.id] = autoPick(race.languageChoice);

  for (const c of cls.proficiencyChoices) {
    const picks = autoPick(c, taken);
    choices[c.id] = picks;
    picks.forEach((p) => taken.add(p));
  }
  for (const c of cls.featureChoices) choices[c.id] = autoPick(c);
  for (const c of cls.equipmentChoices) choices[c.id] = autoPick(c);

  return {
    ...draft,
    abilityMethod: 'standard-array',
    abilities: quickAbilities(cls.index),
    subraceRef: draft.subraceRef ?? (race.subraces[0] ? `srd:${race.subraces[0].index}` : null),
    subclassRef:
      draft.subclassRef ??
      (needsSubclassAtLevel1(cls.index) && cls.level1Subclasses[0]
        ? `srd:${cls.level1Subclasses[0].index}`
        : null),
    choices,
    equipment: { mode: 'class', gold: 0 },
  };
}
