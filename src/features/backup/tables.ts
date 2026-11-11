/**
 * The tables a backup contains, in an order that respects foreign keys (parents first).
 * Roll history is not backed up: it is a short log of dice results, not user content.
 */
import type { SQLiteTable } from 'drizzle-orm/sqlite-core';

import * as s from '@/db/user/schema';

export interface BackupTable {
  /** Name in the backup file (the database table name). */
  name: string;
  table: SQLiteTable;
  /** Properties that identify a row when merging. Most tables use `id`. */
  keys: string[];
}

export const BACKUP_TABLES: readonly BackupTable[] = [
  { name: 'campaigns', table: s.campaigns, keys: ['id'] },
  { name: 'characters', table: s.characters, keys: ['id'] },
  { name: 'character_classes', table: s.characterClasses, keys: ['id'] },
  // These have a natural key, so two devices that both created the same row do not duplicate it.
  { name: 'character_choices', table: s.characterChoices, keys: ['characterId', 'key'] },
  { name: 'character_proficiencies', table: s.characterProficiencies, keys: ['id'] },
  { name: 'modifiers', table: s.modifiers, keys: ['id'] },
  {
    name: 'character_spells',
    table: s.characterSpells,
    keys: ['characterId', 'spellRef', 'classRef'],
  },
  { name: 'spell_slot_usage', table: s.spellSlotUsage, keys: ['characterId', 'kind', 'slotLevel'] },
  { name: 'resources', table: s.resources, keys: ['characterId', 'key'] },
  {
    name: 'character_conditions',
    table: s.characterConditions,
    keys: ['characterId', 'conditionRef'],
  },
  { name: 'inventory_items', table: s.inventoryItems, keys: ['id'] },
  { name: 'homebrew', table: s.homebrew, keys: ['id'] },
  { name: 'notes', table: s.notes, keys: ['id'] },
  { name: 'encounters', table: s.encounters, keys: ['id'] },
  { name: 'combatants', table: s.combatants, keys: ['id'] },
  { name: 'activity_log', table: s.activityLog, keys: ['id'] },
];
