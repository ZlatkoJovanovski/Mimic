/** Turns a stored character (database rows) into the rules engine's CharacterSnapshot. */
import type { CharacterAggregate } from '@/db/user/repos/characters';
import type { EncumbranceVariant } from '@/rules/encumbrance';
import { fromRow } from '@/rules/modifiers';
import type { CharacterSnapshot } from '@/rules/character/types';

/** "srd:fighter" -> "fighter". Homebrew refs ("hb:...") are kept whole so lookups report them as unknown. */
export const contentIndex = (ref: string | null | undefined): string | null =>
  ref ? (ref.startsWith('srd:') ? ref.slice(4) : ref) : null;

export interface SnapshotSettings {
  encumbranceVariant: EncumbranceVariant;
  coinWeight: boolean;
}

export function snapshotFromAggregate(
  a: CharacterAggregate,
  settings: SnapshotSettings,
): CharacterSnapshot {
  const c = a.character;
  return {
    name: c.name,
    raceIndex: contentIndex(c.raceRef),
    subraceIndex: contentIndex(c.subraceRef),
    backgroundIndex: contentIndex(c.backgroundRef),
    customBackground: c.customBackground,
    abilities: { str: c.str, dex: c.dex, con: c.con, int: c.int, wis: c.wis, cha: c.cha },
    classes: a.classes.map((k) => ({
      classIndex: contentIndex(k.classRef) ?? k.classRef,
      subclassIndex: contentIndex(k.subclassRef),
      level: k.level,
      hpRolls: k.hpRolls,
    })),
    choices: Object.fromEntries(a.choices.map((ch) => [ch.key, ch.value])),
    proficiencies: a.proficiencies.map((p) => ({
      kind: p.kind,
      ref: p.ref,
      level: p.level,
      source: p.source,
    })),
    modifiers: a.modifiers.map(fromRow),
    inventory: a.inventory.map((i) => ({
      itemIndex: contentIndex(i.itemRef),
      name: i.customName ?? contentIndex(i.itemRef) ?? 'Item',
      quantity: i.quantity,
      weightEach: i.weightEachOverride,
      equipped: i.equipped === 1,
      attuned: i.attuned === 1,
    })),
    coins: { cp: c.cp, sp: c.sp, ep: c.ep, gp: c.gp, pp: c.pp },
    hp: { current: c.hpCurrent, temp: c.hpTemp, maxOverride: c.hpMaxOverride },
    xp: c.xp,
    settings,
  };
}
