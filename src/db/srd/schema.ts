/**
 * SRD content database (read-only on device). Built offline by scripts/srd/build-srd.ts.
 *
 * Every content table has:
 *   index  - stable id. SRD rows use the 5e-database index ("fireball"); other sources are
 *            namespaced "<source>:<key>" (e.g. "tob-2023:aboleth") so ids never collide.
 *   name   - display name
 *   source - "srd-5.1" or an Open5e document key; drives licences and attribution
 *   data   - the raw source JSON, kept so nothing is lost by normalisation
 * plus the normalised columns used for filtering and rules.
 *
 * The FTS5 table `srd_search` is created by raw SQL in the build script (drizzle cannot create virtual tables).
 */
import { index, integer, primaryKey, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/** Fresh column builders for every table (builders must not be shared). */
const content = () => ({
  index: text('index').primaryKey(),
  name: text('name').notNull(),
  source: text('source').notNull().default('srd-5.1'),
  data: text('data').notNull(),
});

const json = <T>(name: string) => text(name, { mode: 'json' }).$type<T>();

export const srdMeta = sqliteTable('srd_meta', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

// --- Reference tables -------------------------------------------------------------------------

export const abilityScores = sqliteTable('ability_scores', {
  ...content(),
  fullName: text('full_name'),
  desc: text('desc'),
});

export const skills = sqliteTable('skills', {
  ...content(),
  ability: text('ability').notNull(),
  desc: text('desc'),
});

export const conditions = sqliteTable('conditions', {
  ...content(),
  desc: text('desc').notNull(),
});

export const damageTypes = sqliteTable('damage_types', {
  ...content(),
  desc: text('desc'),
});

export const magicSchools = sqliteTable('magic_schools', {
  ...content(),
  desc: text('desc'),
});

export const languages = sqliteTable('languages', {
  ...content(),
  type: text('type'),
  script: text('script'),
});

export const proficiencies = sqliteTable('proficiencies', {
  ...content(),
  type: text('type').notNull(),
  refIndex: text('ref_index'),
});

export const weaponProperties = sqliteTable('weapon_properties', {
  ...content(),
  desc: text('desc'),
});

export const alignments = sqliteTable('alignments', {
  ...content(),
  abbreviation: text('abbreviation'),
  desc: text('desc'),
});

// --- Characters: races, classes ---------------------------------------------------------------

export const races = sqliteTable('races', {
  ...content(),
  speed: integer('speed').notNull(),
  size: text('size').notNull(),
  abilityBonuses: json<{ ability: string; bonus: number }[]>('ability_bonuses').notNull(),
  abilityBonusChoice: json<unknown>('ability_bonus_choice'),
  languageChoice: json<unknown>('language_choice'),
  traitIndexes: json<string[]>('trait_indexes').notNull(),
});

export const subraces = sqliteTable('subraces', {
  ...content(),
  raceIndex: text('race_index').notNull(),
  abilityBonuses: json<{ ability: string; bonus: number }[]>('ability_bonuses').notNull(),
  traitIndexes: json<string[]>('trait_indexes').notNull(),
});

export const traits = sqliteTable('traits', {
  ...content(),
  desc: text('desc').notNull(),
  raceIndexes: json<string[]>('race_indexes').notNull(),
});

export const classes = sqliteTable('classes', {
  ...content(),
  hitDie: integer('hit_die').notNull(),
  savingThrows: json<string[]>('saving_throws').notNull(),
  proficiencyIndexes: json<string[]>('proficiency_indexes').notNull(),
  /** Normalised Choice[] (see src/domain). */
  proficiencyChoices: json<unknown[]>('proficiency_choices').notNull(),
  spellcastingAbility: text('spellcasting_ability'),
  startingEquipment: json<unknown>('starting_equipment'),
  multiclassPrereqs: json<unknown>('multiclass_prereqs'),
});

export const subclasses = sqliteTable('subclasses', {
  ...content(),
  classIndex: text('class_index').notNull(),
});

export const classLevels = sqliteTable(
  'class_levels',
  {
    /** "<class>-<level>" or "<class>-<subclass>-<level>". */
    id: text('id').primaryKey(),
    classIndex: text('class_index').notNull(),
    subclassIndex: text('subclass_index'),
    level: integer('level').notNull(),
    profBonus: integer('prof_bonus'),
    featureIndexes: json<string[]>('feature_indexes').notNull(),
    /** Slots per spell level 1-9 (array of 9). */
    spellSlots: json<number[]>('spell_slots'),
    cantripsKnown: integer('cantrips_known'),
    spellsKnown: integer('spells_known'),
    classSpecific: json<Record<string, unknown>>('class_specific'),
    abilityScoreBonuses: integer('ability_score_bonuses'),
    source: text('source').notNull().default('srd-5.1'),
    data: text('data').notNull(),
  },
  (t) => [index('class_levels_class_level_idx').on(t.classIndex, t.level)],
);

export const features = sqliteTable('features', {
  ...content(),
  classIndex: text('class_index'),
  subclassIndex: text('subclass_index'),
  level: integer('level'),
  desc: text('desc').notNull(),
  /** Normalised Choice (see src/domain), when the feature asks the player to choose. */
  choice: json<unknown>('choice'),
});

export const backgrounds = sqliteTable('backgrounds', {
  ...content(),
  skillProficiencies: json<string[]>('skill_proficiencies'),
  languageChoice: json<unknown>('language_choice'),
  desc: text('desc'),
});

export const feats = sqliteTable('feats', {
  ...content(),
  prerequisites: json<unknown>('prerequisites'),
  desc: text('desc').notNull(),
});

// --- Spells ------------------------------------------------------------------------------------

export const spells = sqliteTable(
  'spells',
  {
    ...content(),
    level: integer('level').notNull(),
    school: text('school'),
    castingTime: text('casting_time'),
    range: text('range'),
    duration: text('duration'),
    concentration: integer('concentration').notNull().default(0),
    ritual: integer('ritual').notNull().default(0),
    components: json<string[]>('components'),
    material: text('material'),
    desc: text('desc').notNull(),
    higherLevel: text('higher_level'),
    damage: json<unknown>('damage'),
    dc: json<unknown>('dc'),
    classIndexes: json<string[]>('class_indexes').notNull(),
    subclassIndexes: json<string[]>('subclass_indexes'),
  },
  (t) => [index('spells_level_idx').on(t.level)],
);

export const spellClasses = sqliteTable(
  'spell_classes',
  {
    spellIndex: text('spell_index').notNull(),
    classIndex: text('class_index').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.spellIndex, t.classIndex] }),
    index('spell_classes_class_idx').on(t.classIndex),
  ],
);

// --- Equipment and magic items -----------------------------------------------------------------

export const equipmentCategories = sqliteTable('equipment_categories', {
  ...content(),
});

export const equipment = sqliteTable(
  'equipment',
  {
    ...content(),
    category: text('category').notNull(),
    weight: real('weight'),
    /** Cost normalised to copper pieces. */
    costCp: integer('cost_cp'),
    weapon: json<unknown>('weapon'),
    armor: json<unknown>('armor'),
    properties: json<string[]>('properties'),
  },
  (t) => [index('equipment_category_idx').on(t.category)],
);

export const magicItems = sqliteTable('magic_items', {
  ...content(),
  rarity: text('rarity'),
  requiresAttunement: integer('requires_attunement').notNull().default(0),
  desc: text('desc').notNull(),
});

// --- Monsters and rules ------------------------------------------------------------------------

export const monsters = sqliteTable(
  'monsters',
  {
    ...content(),
    cr: real('cr').notNull(),
    xp: integer('xp'),
    type: text('type'),
    size: text('size'),
    ac: integer('ac'),
    hp: integer('hp'),
    hpDice: text('hp_dice'),
    speed: json<Record<string, string>>('speed'),
    stats: json<Record<string, number>>('stats'),
  },
  (t) => [index('monsters_cr_idx').on(t.cr)],
);

export const ruleSections = sqliteTable('rule_sections', {
  ...content(),
  ruleIndex: text('rule_index'),
  desc: text('desc').notNull(),
});
