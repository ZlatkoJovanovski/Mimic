import type { SrdDb } from '@/db/srd/repos/common';
import type { UserDb } from '@/db/user/repos/common';
import { createCharacter } from '@/db/user/repos/characters';
import type { NewCharacter } from '@/domain/character';
import { loadRulesLookups } from '@/features/sheet/rules-lookups';
import { contentIndex } from '@/features/sheet/snapshot';
import { deriveCharacter } from '@/rules/character/derive';
import type { CharacterSnapshot } from '@/rules/character/types';

import type { ClassCreationData, CreationDraft, RaceCreationData } from './draft';
import { draftIssues } from './schema';

export interface CommitContext {
  cls: ClassCreationData;
  race: RaceCreationData;
  /** Armor category of an equipment index ("Light", "Medium", "Heavy", "Shield"), if it is armor. */
  armorCategory: (index: string) => string | undefined;
}

const stripSkill = (ref: string) => ref.replace(/^skill-/, '');

/** Items granted by starting equipment: the fixed list plus the chosen option of each prompt. */
export function startingItems(
  draft: CreationDraft,
  cls: ClassCreationData,
): { ref: string; count: number }[] {
  if (draft.equipment.mode !== 'class') return [];
  const items = [...cls.fixedEquipment];
  for (const choice of cls.equipmentChoices) {
    const picked = draft.choices[choice.id]?.[0];
    const option = choice.options.find((o) => o.ref === picked);
    if (!option) continue;
    const parts = option.items ?? [{ ref: option.ref, count: option.count ?? 1 }];
    // "Any martial weapon" style options are decided later; they cannot become an item yet.
    items.push(
      ...parts.filter((p) => !p.ref.startsWith('category:') && !p.ref.startsWith('group:')),
    );
  }
  // Merge duplicates (two handaxes from two sources).
  const merged = new Map<string, number>();
  for (const i of items) merged.set(i.ref, (merged.get(i.ref) ?? 0) + i.count);
  return [...merged.entries()].map(([ref, count]) => ({ ref, count }));
}

/** Convert a finished draft into the input of createCharacter. HP is filled in by the caller. */
export function buildNewCharacter(
  draft: CreationDraft,
  ctx: CommitContext,
  hpCurrent = 0,
): NewCharacter {
  const { cls, race } = ctx;
  const proficiencies: NonNullable<NewCharacter['proficiencies']> = [];

  for (const choice of cls.proficiencyChoices) {
    for (const ref of draft.choices[choice.id] ?? []) {
      proficiencies.push(
        ref.startsWith('skill-')
          ? { kind: 'skill', ref: stripSkill(ref), level: 'proficient', source: 'class' }
          : { kind: 'tool', ref, level: 'proficient', source: 'class' },
      );
    }
  }
  if (race.languageChoice) {
    for (const ref of draft.choices[race.languageChoice.id] ?? []) {
      proficiencies.push({ kind: 'language', ref, level: 'proficient', source: 'race' });
    }
  }

  for (const [key, picks] of Object.entries(draft.choices)) {
    if (key.startsWith('background:') && key.endsWith(':language')) {
      for (const ref of picks)
        proficiencies.push({ kind: 'language', ref, level: 'proficient', source: 'background' });
    }
  }

  let armorEquipped = false;
  let shieldEquipped = false;
  const inventory = startingItems(draft, cls).map((item) => {
    const category = ctx.armorCategory(item.ref);
    let equipped = false;
    if (category === 'Shield' && !shieldEquipped) equipped = shieldEquipped = true;
    else if (category && category !== 'Shield' && !armorEquipped) equipped = armorEquipped = true;
    return { itemRef: `srd:${item.ref}`, quantity: item.count, equipped };
  });

  const classRef = draft.classRef!;
  return {
    name: draft.name,
    raceRef: draft.raceRef,
    subraceRef: draft.subraceRef,
    backgroundRef: draft.backgroundRef,
    customBackground: draft.customBackground,
    abilities: draft.abilities,
    abilityMethod: draft.abilityMethod,
    classes: [{ classRef, subclassRef: draft.subclassRef, level: 1, hpRolls: [] }],
    hpCurrent,
    currency: { gp: draft.equipment.mode === 'gold' ? draft.equipment.gold : 0 },
    choices: Object.entries(draft.choices).map(([key, value]) => ({ key, value })),
    proficiencies,
    inventory,
    spells: [...draft.cantrips, ...draft.spells].map((spellRef) => ({
      spellRef,
      classRef,
      prepared: true,
    })),
  };
}

/** The rules engine's view of a not-yet-saved character, used to compute starting HP. */
export function previewSnapshot(nc: NewCharacter): CharacterSnapshot {
  return {
    name: nc.name,
    raceIndex: contentIndex(nc.raceRef),
    subraceIndex: contentIndex(nc.subraceRef),
    backgroundIndex: contentIndex(nc.backgroundRef),
    customBackground: nc.customBackground
      ? {
          name: nc.customBackground.name,
          skills: nc.customBackground.skills ?? [],
          tools: nc.customBackground.tools ?? [],
          languages: nc.customBackground.languages ?? [],
          feature: nc.customBackground.feature ?? '',
        }
      : null,
    abilities: nc.abilities ?? { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    classes: (nc.classes ?? []).map((c) => ({
      classIndex: contentIndex(c.classRef) ?? c.classRef,
      subclassIndex: contentIndex(c.subclassRef),
      level: c.level,
      hpRolls: c.hpRolls ?? [],
    })),
    choices: Object.fromEntries((nc.choices ?? []).map((c) => [c.key, c.value])),
    proficiencies: (nc.proficiencies ?? []).map((p) => ({
      kind: p.kind,
      ref: p.ref,
      level: p.level ?? 'proficient',
      source: p.source,
    })),
    modifiers: [],
    inventory: (nc.inventory ?? []).map((i) => ({
      itemIndex: contentIndex(i.itemRef),
      name: i.itemRef ?? i.customName ?? 'Item',
      quantity: i.quantity ?? 1,
      weightEach: null,
      equipped: i.equipped ?? false,
      attuned: false,
    })),
    coins: { cp: 0, sp: 0, ep: 0, gp: nc.currency?.gp ?? 0, pp: 0 },
    hp: { current: 0, temp: 0, maxOverride: null },
    xp: 0,
    settings: { encumbranceVariant: 'standard', coinWeight: false },
  };
}

export class DraftInvalidError extends Error {
  constructor(public readonly issues: { step: string; message: string }[]) {
    super(`The character is not complete: ${issues.map((i) => i.message).join('; ')}`);
  }
}

/**
 * Validate the whole draft, work out starting hit points with the rules engine, and save the
 * character. Returns the new character's id. Throws DraftInvalidError listing what is missing.
 */
export function commitDraft(
  userDb: UserDb,
  srdDb: SrdDb,
  draft: CreationDraft,
  ctx: CommitContext,
): string {
  const issues = draftIssues(draft, { cls: ctx.cls, race: ctx.race });
  if (issues.length > 0) throw new DraftInvalidError(issues);

  const provisional = buildNewCharacter(draft, ctx, 0);
  const snapshot = previewSnapshot(provisional);
  const sheet = deriveCharacter(snapshot, loadRulesLookups(srdDb, snapshot));
  return createCharacter(userDb, { ...provisional, hpCurrent: sheet.hp.max.value });
}
