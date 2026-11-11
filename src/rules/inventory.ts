/** Inventory rules: attunement limit and container nesting. */

export const MAX_ATTUNED = 3;

/** A character can be attuned to at most three items at a time. */
export const canAttune = (attunedCount: number): boolean => attunedCount < MAX_ATTUNED;

export interface ContainerNode {
  id: string;
  containerId: string | null;
}

/**
 * Can `itemId` be put into `containerId`? An item cannot be in itself or inside something that is
 * (directly or deeply) inside it. A null container means "not in a container" and is always fine.
 */
export function canPutInContainer(
  items: readonly ContainerNode[],
  itemId: string,
  containerId: string | null,
): boolean {
  if (containerId === null) return true;
  if (itemId === containerId) return false;
  const byId = new Map(items.map((i) => [i.id, i]));
  let cursor: string | null = containerId;
  const seen = new Set<string>();
  while (cursor !== null) {
    if (cursor === itemId) return false;
    if (seen.has(cursor)) return false; // an existing loop: refuse to make it worse
    seen.add(cursor);
    cursor = byId.get(cursor)?.containerId ?? null;
  }
  return true;
}

export interface InventoryGroup<T extends ContainerNode> {
  /** The container item, or null for items carried loose. */
  container: T | null;
  items: T[];
}

/**
 * Top-level display groups: loose items first, then one group per container that holds something.
 * Items nested more than one level deep are shown inside their nearest container.
 */
export function groupByContainer<T extends ContainerNode>(
  items: readonly T[],
): InventoryGroup<T>[] {
  const ids = new Set(items.map((i) => i.id));
  const loose = items.filter((i) => i.containerId === null || !ids.has(i.containerId));
  const groups: InventoryGroup<T>[] = [{ container: null, items: loose }];
  const holders = items.filter((i) => items.some((o) => o.containerId === i.id));
  for (const holder of holders) {
    groups.push({ container: holder, items: items.filter((i) => i.containerId === holder.id) });
  }
  return groups;
}

/** Words that mark an item as something that holds other items. */
const CONTAINER_WORDS =
  /\b(backpack|bag|pouch|sack|chest|case|quiver|satchel|haversack|basket|barrel|box|crate|trunk|bandolier|portable hole)\b/i;

/** Only bags, packs, chests and the like can hold other items (not armor, weapons or jewelry). */
export const isContainerName = (name: string): boolean => CONTAINER_WORDS.test(name);
