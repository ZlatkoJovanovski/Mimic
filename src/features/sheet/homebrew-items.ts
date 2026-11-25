/**
 * Homebrew items in the rules engine. An item with a reference like "hb:<id>" gets equipment
 * information (armor, weapon, weight) and, while equipped, its modifiers. Items that need
 * attunement only give their modifiers while attuned.
 */
import type { UserDb } from '@/db/user/repos/common';
import { getHomebrew } from '@/db/user/repos/homebrew';
import { grantedFeatureIds } from '@/db/user/repos/granted-features';
import type { FeatureData, ItemData } from '@/domain/homebrew';
import type { CharacterSnapshot, EquipmentInfo, RulesLookups } from '@/rules/character/types';
import type { Modifier } from '@/rules/modifiers';

export interface HomebrewItem {
  name: string;
  data: ItemData;
}

const hbId = (itemIndex: string | null): string | null =>
  itemIndex?.startsWith('hb:') ? itemIndex.slice(3) : null;

/** Load the homebrew items a snapshot carries. Missing or invalid entries are left out. */
export function loadHomebrewItems(
  db: UserDb,
  snapshot: CharacterSnapshot,
): Map<string, HomebrewItem> {
  const out = new Map<string, HomebrewItem>();
  for (const item of snapshot.inventory) {
    const id = hbId(item.itemIndex);
    if (!id || !item.itemIndex || out.has(item.itemIndex)) continue;
    const entry = getHomebrew(db, id);
    if (entry && entry.kind === 'item')
      out.set(item.itemIndex, { name: entry.name, data: entry.data });
  }
  return out;
}

function toEquipment(index: string, item: HomebrewItem): EquipmentInfo {
  const { data } = item;
  return {
    index,
    name: item.name,
    category: data.category,
    weight: data.weight,
    armor: data.armor
      ? {
          name: item.name,
          category: data.armor.category,
          base: data.armor.base,
          dexBonus: data.armor.dexBonus,
          maxBonus: data.armor.maxBonus,
          strMinimum: data.armor.strMinimum,
          stealthDisadvantage: data.armor.stealthDisadvantage,
        }
      : null,
    weapon: data.weapon
      ? {
          category: data.weapon.category,
          melee: data.weapon.melee,
          damage: data.weapon.damage,
          twoHandedDamage: data.weapon.twoHandedDamage,
          range: data.weapon.range,
          properties: data.weapon.properties,
        }
      : null,
  };
}

/**
 * Add the homebrew items to the lookups, and the modifiers of equipped (and, where required,
 * attuned) ones to the snapshot. Returns a new snapshot; the lookups are filled in place.
 */
export function applyHomebrewItems(
  snapshot: CharacterSnapshot,
  lookups: RulesLookups,
  items: ReadonlyMap<string, HomebrewItem>,
): CharacterSnapshot {
  if (items.size === 0) return snapshot;
  for (const [index, item] of items) lookups.equipment.set(index, toEquipment(index, item));

  const modifiers: Modifier[] = [];
  const inventory = snapshot.inventory.map((i) => {
    const item = i.itemIndex ? items.get(i.itemIndex) : undefined;
    if (!item) return i;
    const active = i.equipped && (!item.data.magic?.requiresAttunement || i.attuned);
    if (active) {
      for (const m of item.data.modifiers) {
        modifiers.push({
          target: m.target,
          op: m.op,
          value: m.value,
          label: m.label || item.name,
          note: m.note,
          appliesTo: m.appliesTo,
          active: true,
        });
      }
    }
    return { ...i, name: i.name === i.itemIndex ? item.name : i.name };
  });
  return { ...snapshot, inventory, modifiers: [...snapshot.modifiers, ...modifiers] };
}

/** A homebrew feature a character has been given: its text, bonuses and optional limited resource. */
export interface GrantedFeature {
  id: string;
  name: string;
  data: FeatureData;
}

/** Load the homebrew features granted to the snapshot's character. Deleted ones are left out. */
export function loadGrantedFeatures(db: UserDb, snapshot: CharacterSnapshot): GrantedFeature[] {
  const out: GrantedFeature[] = [];
  for (const id of grantedFeatureIds(snapshot.choices)) {
    const entry = getHomebrew(db, id);
    if (entry && entry.kind === 'feature') out.push({ id, name: entry.name, data: entry.data });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

/** Add the modifiers of granted features to the snapshot. */
export function applyGrantedFeatures(
  snapshot: CharacterSnapshot,
  features: readonly GrantedFeature[],
): CharacterSnapshot {
  if (features.length === 0) return snapshot;
  const modifiers: Modifier[] = features.flatMap((f) =>
    f.data.modifiers.map((m) => ({
      target: m.target,
      op: m.op,
      value: m.value,
      label: m.label || f.name,
      note: m.note,
      appliesTo: m.appliesTo,
      active: true,
    })),
  );
  return { ...snapshot, modifiers: [...snapshot.modifiers, ...modifiers] };
}

/** Everything homebrew that changes a character's numbers: carried items and granted features. */
export function applyHomebrew(
  db: UserDb,
  base: CharacterSnapshot,
  lookups: RulesLookups,
): { snapshot: CharacterSnapshot; features: GrantedFeature[] } {
  const withItems = applyHomebrewItems(base, lookups, loadHomebrewItems(db, base));
  const features = loadGrantedFeatures(db, base);
  return { snapshot: applyGrantedFeatures(withItems, features), features };
}
