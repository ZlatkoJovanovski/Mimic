/** Value sets shared by the domain layer and the database schema. */
export const ABILITY_METHODS = ['standard-array', 'point-buy', 'roll', 'manual'] as const;
export const PROFICIENCY_KINDS = [
  'skill',
  'save',
  'tool',
  'armor',
  'weapon',
  'language',
  'instrument',
] as const;
export const PROFICIENCY_LEVELS = ['proficient', 'expertise'] as const;
export const PROFICIENCY_SOURCES = ['race', 'class', 'background', 'feat', 'custom'] as const;
export const MODIFIER_OPS = ['add', 'set', 'min'] as const;
export const SLOT_KINDS = ['standard', 'pact'] as const;
export const RESET_ON = ['short', 'long', 'dawn', 'manual'] as const;
export const HOMEBREW_KINDS = ['item', 'spell', 'feature', 'monster', 'condition'] as const;
export const ENCOUNTER_STATUS = ['setup', 'active', 'ended'] as const;
export const COMBATANT_KINDS = ['character', 'monster', 'custom'] as const;

export type AbilityKey = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';
export const ABILITY_KEYS: readonly AbilityKey[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
