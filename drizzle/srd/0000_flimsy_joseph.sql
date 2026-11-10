CREATE TABLE `ability_scores` (
	`index` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`source` text DEFAULT 'srd-5.1' NOT NULL,
	`data` text NOT NULL,
	`full_name` text,
	`desc` text
);
--> statement-breakpoint
CREATE TABLE `alignments` (
	`index` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`source` text DEFAULT 'srd-5.1' NOT NULL,
	`data` text NOT NULL,
	`abbreviation` text,
	`desc` text
);
--> statement-breakpoint
CREATE TABLE `backgrounds` (
	`index` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`source` text DEFAULT 'srd-5.1' NOT NULL,
	`data` text NOT NULL,
	`skill_proficiencies` text,
	`language_choice` text,
	`desc` text
);
--> statement-breakpoint
CREATE TABLE `class_levels` (
	`id` text PRIMARY KEY NOT NULL,
	`class_index` text NOT NULL,
	`subclass_index` text,
	`level` integer NOT NULL,
	`prof_bonus` integer,
	`feature_indexes` text NOT NULL,
	`spell_slots` text,
	`cantrips_known` integer,
	`spells_known` integer,
	`class_specific` text,
	`ability_score_bonuses` integer,
	`source` text DEFAULT 'srd-5.1' NOT NULL,
	`data` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `class_levels_class_level_idx` ON `class_levels` (`class_index`,`level`);--> statement-breakpoint
CREATE TABLE `classes` (
	`index` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`source` text DEFAULT 'srd-5.1' NOT NULL,
	`data` text NOT NULL,
	`hit_die` integer NOT NULL,
	`saving_throws` text NOT NULL,
	`proficiency_indexes` text NOT NULL,
	`proficiency_choices` text NOT NULL,
	`spellcasting_ability` text,
	`starting_equipment` text,
	`multiclass_prereqs` text
);
--> statement-breakpoint
CREATE TABLE `conditions` (
	`index` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`source` text DEFAULT 'srd-5.1' NOT NULL,
	`data` text NOT NULL,
	`desc` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `damage_types` (
	`index` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`source` text DEFAULT 'srd-5.1' NOT NULL,
	`data` text NOT NULL,
	`desc` text
);
--> statement-breakpoint
CREATE TABLE `equipment` (
	`index` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`source` text DEFAULT 'srd-5.1' NOT NULL,
	`data` text NOT NULL,
	`category` text NOT NULL,
	`weight` real,
	`cost_cp` integer,
	`weapon` text,
	`armor` text,
	`properties` text
);
--> statement-breakpoint
CREATE INDEX `equipment_category_idx` ON `equipment` (`category`);--> statement-breakpoint
CREATE TABLE `equipment_categories` (
	`index` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`source` text DEFAULT 'srd-5.1' NOT NULL,
	`data` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `feats` (
	`index` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`source` text DEFAULT 'srd-5.1' NOT NULL,
	`data` text NOT NULL,
	`prerequisites` text,
	`desc` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `features` (
	`index` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`source` text DEFAULT 'srd-5.1' NOT NULL,
	`data` text NOT NULL,
	`class_index` text,
	`subclass_index` text,
	`level` integer,
	`desc` text NOT NULL,
	`choice` text
);
--> statement-breakpoint
CREATE TABLE `languages` (
	`index` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`source` text DEFAULT 'srd-5.1' NOT NULL,
	`data` text NOT NULL,
	`type` text,
	`script` text
);
--> statement-breakpoint
CREATE TABLE `magic_items` (
	`index` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`source` text DEFAULT 'srd-5.1' NOT NULL,
	`data` text NOT NULL,
	`rarity` text,
	`requires_attunement` integer DEFAULT 0 NOT NULL,
	`desc` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `magic_schools` (
	`index` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`source` text DEFAULT 'srd-5.1' NOT NULL,
	`data` text NOT NULL,
	`desc` text
);
--> statement-breakpoint
CREATE TABLE `monsters` (
	`index` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`source` text DEFAULT 'srd-5.1' NOT NULL,
	`data` text NOT NULL,
	`cr` real NOT NULL,
	`xp` integer,
	`type` text,
	`size` text,
	`ac` integer,
	`hp` integer,
	`hp_dice` text,
	`speed` text,
	`stats` text
);
--> statement-breakpoint
CREATE INDEX `monsters_cr_idx` ON `monsters` (`cr`);--> statement-breakpoint
CREATE TABLE `proficiencies` (
	`index` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`source` text DEFAULT 'srd-5.1' NOT NULL,
	`data` text NOT NULL,
	`type` text NOT NULL,
	`ref_index` text
);
--> statement-breakpoint
CREATE TABLE `races` (
	`index` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`source` text DEFAULT 'srd-5.1' NOT NULL,
	`data` text NOT NULL,
	`speed` integer NOT NULL,
	`size` text NOT NULL,
	`ability_bonuses` text NOT NULL,
	`ability_bonus_choice` text,
	`language_choice` text,
	`trait_indexes` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `rule_sections` (
	`index` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`source` text DEFAULT 'srd-5.1' NOT NULL,
	`data` text NOT NULL,
	`rule_index` text,
	`desc` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `skills` (
	`index` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`source` text DEFAULT 'srd-5.1' NOT NULL,
	`data` text NOT NULL,
	`ability` text NOT NULL,
	`desc` text
);
--> statement-breakpoint
CREATE TABLE `spell_classes` (
	`spell_index` text NOT NULL,
	`class_index` text NOT NULL,
	PRIMARY KEY(`spell_index`, `class_index`)
);
--> statement-breakpoint
CREATE INDEX `spell_classes_class_idx` ON `spell_classes` (`class_index`);--> statement-breakpoint
CREATE TABLE `spells` (
	`index` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`source` text DEFAULT 'srd-5.1' NOT NULL,
	`data` text NOT NULL,
	`level` integer NOT NULL,
	`school` text,
	`casting_time` text,
	`range` text,
	`duration` text,
	`concentration` integer DEFAULT 0 NOT NULL,
	`ritual` integer DEFAULT 0 NOT NULL,
	`components` text,
	`material` text,
	`desc` text NOT NULL,
	`higher_level` text,
	`damage` text,
	`dc` text,
	`class_indexes` text NOT NULL,
	`subclass_indexes` text
);
--> statement-breakpoint
CREATE INDEX `spells_level_idx` ON `spells` (`level`);--> statement-breakpoint
CREATE TABLE `srd_meta` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `subclasses` (
	`index` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`source` text DEFAULT 'srd-5.1' NOT NULL,
	`data` text NOT NULL,
	`class_index` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `subraces` (
	`index` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`source` text DEFAULT 'srd-5.1' NOT NULL,
	`data` text NOT NULL,
	`race_index` text NOT NULL,
	`ability_bonuses` text NOT NULL,
	`trait_indexes` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `traits` (
	`index` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`source` text DEFAULT 'srd-5.1' NOT NULL,
	`data` text NOT NULL,
	`desc` text NOT NULL,
	`race_indexes` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `weapon_properties` (
	`index` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`source` text DEFAULT 'srd-5.1' NOT NULL,
	`data` text NOT NULL,
	`desc` text
);
