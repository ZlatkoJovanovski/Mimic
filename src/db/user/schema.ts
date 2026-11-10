/**
 * User database (mimic.db): characters, inventory, notes, encounters, homebrew.
 * Every table has `id` (uuid text), `created_at`, `updated_at` (epoch ms), except the two
 * composite-key tables (spell_slot_usage, character_conditions).
 * Content is referenced by ContentRef strings ("srd:<index>" or "hb:<id>"); see src/domain/content-ref.ts.
 * FTS tables (notes_fts, homebrew_search) are created in a hand-written migration.
 */
import {
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  unique,
  type AnySQLiteColumn,
} from 'drizzle-orm/sqlite-core';

const common = () => ({
  id: text('id').primaryKey(),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

const json = <T>(name: string) => text(name, { mode: 'json' }).$type<T>();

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

export const campaigns = sqliteTable('campaigns', {
  ...common(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  deletedAt: integer('deleted_at'),
});

export const characters = sqliteTable(
  'characters',
  {
    ...common(),
    campaignId: text('campaign_id').references(() => campaigns.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    raceRef: text('race_ref'),
    subraceRef: text('subrace_ref'),
    backgroundRef: text('background_ref'),
    customBackground: json<{
      name: string;
      skills: string[];
      tools: string[];
      languages: string[];
      feature: string;
    }>('custom_background'),
    alignment: text('alignment'),
    xp: integer('xp').notNull().default(0),
    // Base ability scores, before racial bonuses.
    str: integer('str').notNull().default(10),
    dex: integer('dex').notNull().default(10),
    con: integer('con').notNull().default(10),
    int: integer('int').notNull().default(10),
    wis: integer('wis').notNull().default(10),
    cha: integer('cha').notNull().default(10),
    abilityMethod: text('ability_method', { enum: ABILITY_METHODS }).notNull().default('manual'),
    hpCurrent: integer('hp_current').notNull().default(0),
    hpTemp: integer('hp_temp').notNull().default(0),
    hpMaxOverride: integer('hp_max_override'),
    deathSuccess: integer('death_success').notNull().default(0),
    deathFail: integer('death_fail').notNull().default(0),
    inspiration: integer('inspiration').notNull().default(0),
    exhaustion: integer('exhaustion').notNull().default(0),
    concentrationSpellRef: text('concentration_spell_ref'),
    cp: integer('cp').notNull().default(0),
    sp: integer('sp').notNull().default(0),
    ep: integer('ep').notNull().default(0),
    gp: integer('gp').notNull().default(0),
    pp: integer('pp').notNull().default(0),
    portraitUri: text('portrait_uri'),
    appearanceNotes: text('appearance_notes').notNull().default(''),
    deletedAt: integer('deleted_at'),
  },
  (t) => [index('characters_campaign_idx').on(t.campaignId)],
);

const characterId = () =>
  text('character_id')
    .notNull()
    .references(() => characters.id, { onDelete: 'cascade' });

export const characterClasses = sqliteTable(
  'character_classes',
  {
    ...common(),
    characterId: characterId(),
    classRef: text('class_ref').notNull(),
    subclassRef: text('subclass_ref'),
    level: integer('level').notNull().default(1),
    /** 0 = starting class (decides starting proficiencies and max HD at level 1). */
    ordinal: integer('ordinal').notNull().default(0),
    hpRolls: json<number[]>('hp_rolls').notNull().default([]),
    hitDiceUsed: integer('hit_dice_used').notNull().default(0),
  },
  (t) => [index('character_classes_character_idx').on(t.characterId)],
);

/** Deterministic keys, e.g. `race:half-elf:ability`, `class:fighter:1:fighting-style`, `level:fighter:4:asi`. */
export const characterChoices = sqliteTable(
  'character_choices',
  {
    ...common(),
    characterId: characterId(),
    key: text('key').notNull(),
    value: json<unknown>('value').notNull(),
  },
  (t) => [
    unique('character_choices_unique').on(t.characterId, t.key),
    index('character_choices_character_idx').on(t.characterId),
  ],
);

/** Only choice-derived and custom proficiencies; fixed ones are derived from SRD content. */
export const characterProficiencies = sqliteTable(
  'character_proficiencies',
  {
    ...common(),
    characterId: characterId(),
    kind: text('kind', { enum: PROFICIENCY_KINDS }).notNull(),
    ref: text('ref').notNull(),
    level: text('level', { enum: PROFICIENCY_LEVELS }).notNull().default('proficient'),
    source: text('source', { enum: PROFICIENCY_SOURCES }).notNull(),
  },
  (t) => [index('character_proficiencies_character_idx').on(t.characterId)],
);

/** Numeric effects on derived values. Order of application: base, set (highest wins), add (sum), min (floor). */
export const modifiers = sqliteTable(
  'modifiers',
  {
    ...common(),
    characterId: characterId(),
    /** e.g. ac | save:dex | skill:stealth | speed | hp_max | initiative | attack | damage | spell_dc | spell_attack | ability:str */
    target: text('target').notNull(),
    op: text('op', { enum: MODIFIER_OPS }).notNull(),
    value: integer('value').notNull(),
    sourceLabel: text('source_label').notNull().default(''),
    sourceRef: text('source_ref'),
    active: integer('active').notNull().default(1),
  },
  (t) => [index('modifiers_character_idx').on(t.characterId)],
);

export const characterSpells = sqliteTable(
  'character_spells',
  {
    ...common(),
    characterId: characterId(),
    spellRef: text('spell_ref').notNull(),
    classRef: text('class_ref').notNull(),
    prepared: integer('prepared').notNull().default(0),
    alwaysPrepared: integer('always_prepared').notNull().default(0),
    notes: text('notes').notNull().default(''),
  },
  (t) => [index('character_spells_character_idx').on(t.characterId)],
);

export const spellSlotUsage = sqliteTable(
  'spell_slot_usage',
  {
    characterId: characterId(),
    kind: text('kind', { enum: SLOT_KINDS }).notNull(),
    slotLevel: integer('slot_level').notNull(),
    used: integer('used').notNull().default(0),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.characterId, t.kind, t.slotLevel] }),
    index('spell_slot_usage_character_idx').on(t.characterId),
  ],
);

export const resources = sqliteTable(
  'resources',
  {
    ...common(),
    characterId: characterId(),
    key: text('key').notNull(),
    name: text('name').notNull(),
    maxOverride: integer('max_override'),
    current: integer('current').notNull().default(0),
    resetOn: text('reset_on', { enum: RESET_ON }).notNull().default('long'),
    sourceRef: text('source_ref'),
    sort: integer('sort').notNull().default(0),
  },
  (t) => [index('resources_character_idx').on(t.characterId)],
);

export const characterConditions = sqliteTable(
  'character_conditions',
  {
    characterId: characterId(),
    conditionRef: text('condition_ref').notNull(),
    note: text('note').notNull().default(''),
    updatedAt: integer('updated_at').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.characterId, t.conditionRef] }),
    index('character_conditions_character_idx').on(t.characterId),
  ],
);

export const inventoryItems = sqliteTable(
  'inventory_items',
  {
    ...common(),
    characterId: characterId(),
    itemRef: text('item_ref'),
    customName: text('custom_name'),
    quantity: integer('quantity').notNull().default(1),
    weightEachOverride: real('weight_each_override'),
    equipped: integer('equipped').notNull().default(0),
    attuned: integer('attuned').notNull().default(0),
    containerId: text('container_id').references((): AnySQLiteColumn => inventoryItems.id, {
      onDelete: 'set null',
    }),
    notes: text('notes').notNull().default(''),
    sort: integer('sort').notNull().default(0),
  },
  (t) => [
    index('inventory_items_character_idx').on(t.characterId),
    index('inventory_items_container_idx').on(t.containerId),
  ],
);

export const homebrew = sqliteTable('homebrew', {
  ...common(),
  kind: text('kind', { enum: HOMEBREW_KINDS }).notNull(),
  name: text('name').notNull(),
  /** Same shape as the normalised SRD row of that kind; validated by src/domain/homebrew.ts. */
  data: json<Record<string, unknown>>('data').notNull(),
  deletedAt: integer('deleted_at'),
});

export const notes = sqliteTable(
  'notes',
  {
    ...common(),
    characterId: text('character_id').references(() => characters.id, { onDelete: 'cascade' }),
    campaignId: text('campaign_id').references(() => campaigns.id, { onDelete: 'cascade' }),
    title: text('title').notNull().default(''),
    body: text('body').notNull().default(''),
    tags: json<string[]>('tags').notNull().default([]),
    sessionDate: text('session_date'),
    pinned: integer('pinned').notNull().default(0),
    deletedAt: integer('deleted_at'),
  },
  (t) => [
    index('notes_character_idx').on(t.characterId),
    index('notes_campaign_idx').on(t.campaignId),
  ],
);

export const encounters = sqliteTable(
  'encounters',
  {
    ...common(),
    campaignId: text('campaign_id').references(() => campaigns.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    round: integer('round').notNull().default(1),
    turnIndex: integer('turn_index').notNull().default(0),
    status: text('status', { enum: ENCOUNTER_STATUS }).notNull().default('setup'),
  },
  (t) => [index('encounters_campaign_idx').on(t.campaignId)],
);

export const combatants = sqliteTable(
  'combatants',
  {
    ...common(),
    encounterId: text('encounter_id')
      .notNull()
      .references(() => encounters.id, { onDelete: 'cascade' }),
    kind: text('kind', { enum: COMBATANT_KINDS }).notNull(),
    ref: text('ref'),
    name: text('name').notNull(),
    initiative: real('initiative'),
    initBonus: integer('init_bonus').notNull().default(0),
    hpCurrent: integer('hp_current').notNull().default(0),
    hpMax: integer('hp_max').notNull().default(0),
    hpTemp: integer('hp_temp').notNull().default(0),
    ac: integer('ac').notNull().default(10),
    conditions: json<string[]>('conditions').notNull().default([]),
    hidden: integer('hidden').notNull().default(0),
    sort: integer('sort').notNull().default(0),
  },
  (t) => [index('combatants_encounter_idx').on(t.encounterId)],
);

/** Capped to the latest 500 rows by the repository on insert. */
export const rollHistory = sqliteTable(
  'roll_history',
  {
    ...common(),
    expression: text('expression').notNull(),
    label: text('label').notNull().default(''),
    result: json<unknown>('result').notNull(),
    total: integer('total').notNull(),
    characterId: text('character_id').references(() => characters.id, { onDelete: 'set null' }),
  },
  (t) => [index('roll_history_character_idx').on(t.characterId)],
);

/** Written by combat, rest and spell-cast actions; feeds the post-MVP session recap. */
export const activityLog = sqliteTable(
  'activity_log',
  {
    ...common(),
    characterId: text('character_id').references(() => characters.id, { onDelete: 'set null' }),
    encounterId: text('encounter_id').references(() => encounters.id, { onDelete: 'set null' }),
    type: text('type').notNull(),
    payload: json<Record<string, unknown>>('payload').notNull(),
  },
  (t) => [
    index('activity_log_character_idx').on(t.characterId),
    index('activity_log_encounter_idx').on(t.encounterId),
  ],
);
