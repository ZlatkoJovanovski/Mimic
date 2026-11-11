/** Inventory rows joined with bundled item data (names, weights, attunement). */
import type { SrdDb } from '@/db/srd/repos/common';
import { getManyEquipment } from '@/db/srd/repos/equipment';
import { getManyMagicItems } from '@/db/srd/repos/magic-items';
import type { CharacterAggregate } from '@/db/user/repos/characters';
import { refLabel } from '@/lib/ref-label';
import { isContainerName } from '@/rules/inventory';

export interface InventoryEntry {
  id: string;
  itemRef: string | null;
  name: string;
  category: string | null;
  quantity: number;
  /** Weight of one, in pounds: the override, else the bundled value, else null. */
  weightEach: number | null;
  weightOverridden: boolean;
  equipped: boolean;
  attuned: boolean;
  containerId: string | null;
  requiresAttunement: boolean;
  /** Armor, shields and weapons: items that make sense to equip. */
  equippable: boolean;
  /** Can other items be put inside it (a pack, bag or chest). */
  isContainer: boolean;
  notes: string;
}

const index = (ref: string | null) => (ref ? ref.replace(/^srd:/, '') : null);

export function loadInventory(db: SrdDb, aggregate: CharacterAggregate): InventoryEntry[] {
  const indexes = aggregate.inventory.flatMap((i) => (i.itemRef ? [index(i.itemRef)!] : []));
  const equipment = new Map(getManyEquipment(db, indexes).map((e) => [e.index, e]));
  const magic = new Map(getManyMagicItems(db, indexes).map((m) => [m.index, m]));

  return aggregate.inventory.map((row) => {
    const key = index(row.itemRef);
    const eq = key ? equipment.get(key) : undefined;
    const mg = key && !eq ? magic.get(key) : undefined;
    const category = eq?.category ?? (mg ? 'magic-item' : null);
    const name = row.customName ?? eq?.name ?? mg?.name ?? (key ? refLabel(key) : 'Item');
    return {
      id: row.id,
      itemRef: row.itemRef,
      name,
      category,
      quantity: row.quantity,
      weightEach: row.weightEachOverride ?? eq?.weight ?? null,
      weightOverridden: row.weightEachOverride !== null,
      equipped: row.equipped === 1,
      attuned: row.attuned === 1,
      containerId: row.containerId,
      requiresAttunement: mg?.requiresAttunement === 1,
      equippable: !!eq && (eq.armor != null || eq.weapon != null),
      isContainer: isContainerName(name),
      notes: row.notes,
    };
  });
}
