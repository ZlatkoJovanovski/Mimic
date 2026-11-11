import { useQuery } from '@tanstack/react-query';

import { getSrdDb } from '@/db/srd/client';
import { getUserDb } from '@/db/user/client';
import { getAggregate, listCharacters } from '@/db/user/repos/characters';
import { useSettings } from '@/stores/settings';
import { applyHomebrewItems, loadHomebrewItems } from '@/features/sheet/homebrew-items';
import { loadRulesLookups } from '@/features/sheet/rules-lookups';
import { snapshotFromAggregate } from '@/features/sheet/snapshot';
import { deriveCharacter } from '@/rules/character/derive';

import { characterKeys } from '../keys';

export interface CharacterCardData {
  id: string;
  name: string;
  /** "Human Fighter 3" or "Elf Fighter 2 / Wizard 1". */
  subtitle: string;
  hpCurrent: number;
  hpMax: number;
  hpTemp: number;
  totalLevel: number;
  armorClass: number;
  /** Initiative bonus (Dexterity modifier and other bonuses). */
  initiative: number;
}

/** Characters for the list screen, with name labels and maximum HP from the rules engine. */
export function useCharacterCards() {
  const encumbranceVariant = useSettings((s) => s.encumbranceVariant);
  const coinWeight = useSettings((s) => s.coinWeight);
  return useQuery<CharacterCardData[]>({
    queryKey: [...characterKeys.cards(), encumbranceVariant, coinWeight],
    queryFn: () =>
      listCharacters(getUserDb()).flatMap((summary) => {
        const aggregate = getAggregate(getUserDb(), summary.id);
        if (!aggregate) return [];
        const base = snapshotFromAggregate(aggregate, { encumbranceVariant, coinWeight });
        const lookups = loadRulesLookups(getSrdDb(), base);
        const snapshot = applyHomebrewItems(base, lookups, loadHomebrewItems(getUserDb(), base));
        const sheet = deriveCharacter(snapshot, lookups);
        const raceName = snapshot.raceIndex
          ? (lookups.races.get(snapshot.raceIndex)?.name ?? '')
          : '';
        const classLine = snapshot.classes
          .map((c) => `${lookups.classes.get(c.classIndex)?.name ?? c.classIndex} ${c.level}`)
          .join(' / ');
        return [
          {
            id: summary.id,
            name: summary.name,
            subtitle: [raceName, classLine].filter(Boolean).join(' '),
            hpCurrent: sheet.hp.current,
            hpMax: sheet.hp.max.value,
            hpTemp: sheet.hp.temp,
            totalLevel: sheet.totalLevel,
            armorClass: sheet.armorClass.value,
            initiative: sheet.initiative.value,
          },
        ];
      }),
  });
}
