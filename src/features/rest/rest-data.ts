/** Resources and rest state for a loaded character sheet. */
import { getClasses, getClassLevels } from '@/db/srd/repos/classes';
import type { SrdDb } from '@/db/srd/repos/common';
import type { CharacterAggregate } from '@/db/user/repos/characters';
import { ABILITY_KEYS, type AbilityKey } from '@/domain/enums';
import type { GrantedFeature } from '@/features/sheet/homebrew-items';
import type { CharacterSnapshot, DerivedSheet } from '@/rules/character/types';
import type { RestState } from '@/rules/rest';
import {
  defaultResources,
  resolveResources,
  type ResourceDef,
  type ResourceState,
} from '@/rules/resources';

export interface RestData {
  defs: ResourceDef[];
  resources: ResourceState[];
  state: RestState;
  conMod: number;
  classNames: Record<string, string>;
}

export function loadRestData(
  db: SrdDb,
  input: {
    aggregate: CharacterAggregate;
    snapshot: CharacterSnapshot;
    sheet: DerivedSheet;
    /** Homebrew features the character has; those with a limited resource add one to track. */
    homebrewFeatures?: readonly GrantedFeature[];
  },
): RestData {
  const { aggregate, snapshot, sheet } = input;
  const infos = new Map(
    getClasses(
      db,
      snapshot.classes.map((c) => c.classIndex),
    ).map((c) => [c.index, c]),
  );
  const mods = Object.fromEntries(
    ABILITY_KEYS.map((a) => [a, sheet.abilities[a].modifier]),
  ) as Record<AbilityKey, number>;

  const classDefs = defaultResources(
    snapshot.classes.map((c) => ({
      classIndex: c.classIndex,
      level: c.level,
      classSpecific:
        getClassLevels(db, c.classIndex).find((r) => r.level === c.level && !r.subclassIndex)
          ?.classSpecific ?? null,
    })),
    mods,
  );
  const defs: ResourceDef[] = [
    ...classDefs,
    ...(input.homebrewFeatures ?? []).flatMap((f) =>
      f.data.resource
        ? [
            {
              key: `hb:${f.id}`,
              name: f.data.resource.name,
              max: f.data.resource.max,
              resetOn: f.data.resource.resetOn,
              classIndex: 'homebrew',
            },
          ]
        : [],
    ),
  ];
  const resources = resolveResources(
    defs,
    aggregate.resources.map((r) => ({
      key: r.key,
      current: r.current,
      maxOverride: r.maxOverride,
    })),
  );

  const sum = (kind: 'standard' | 'pact') =>
    aggregate.slotUsage.filter((u) => u.kind === kind).reduce((n, u) => n + u.used, 0);

  return {
    defs,
    resources,
    conMod: mods.con,
    classNames: Object.fromEntries(
      snapshot.classes.map((c) => [c.classIndex, infos.get(c.classIndex)?.name ?? c.classIndex]),
    ),
    state: {
      hp: { current: sheet.hp.current, max: sheet.hp.max.value, temp: sheet.hp.temp },
      exhaustion: aggregate.character.exhaustion,
      deathSuccess: aggregate.character.deathSuccess,
      deathFail: aggregate.character.deathFail,
      hitDice: snapshot.classes.map((c) => ({
        classIndex: c.classIndex,
        die: infos.get(c.classIndex)?.hitDie ?? 8,
        total: c.level,
        used: aggregate.classes.find((k) => k.classRef === `srd:${c.classIndex}`)?.hitDiceUsed ?? 0,
      })),
      resources,
      slotsUsed: { standard: sum('standard'), pact: sum('pact') },
      concentration: aggregate.character.concentrationSpellRef,
    },
  };
}
