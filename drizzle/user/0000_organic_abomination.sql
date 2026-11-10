CREATE TABLE `activity_log` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`character_id` text,
	`encounter_id` text,
	`type` text NOT NULL,
	`payload` text NOT NULL,
	FOREIGN KEY (`character_id`) REFERENCES `characters`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`encounter_id`) REFERENCES `encounters`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `activity_log_character_idx` ON `activity_log` (`character_id`);--> statement-breakpoint
CREATE INDEX `activity_log_encounter_idx` ON `activity_log` (`encounter_id`);--> statement-breakpoint
CREATE TABLE `campaigns` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`name` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE TABLE `character_choices` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`character_id` text NOT NULL,
	`key` text NOT NULL,
	`value` text NOT NULL,
	FOREIGN KEY (`character_id`) REFERENCES `characters`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `character_choices_character_idx` ON `character_choices` (`character_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `character_choices_unique` ON `character_choices` (`character_id`,`key`);--> statement-breakpoint
CREATE TABLE `character_classes` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`character_id` text NOT NULL,
	`class_ref` text NOT NULL,
	`subclass_ref` text,
	`level` integer DEFAULT 1 NOT NULL,
	`ordinal` integer DEFAULT 0 NOT NULL,
	`hp_rolls` text DEFAULT '[]' NOT NULL,
	`hit_dice_used` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`character_id`) REFERENCES `characters`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `character_classes_character_idx` ON `character_classes` (`character_id`);--> statement-breakpoint
CREATE TABLE `character_conditions` (
	`character_id` text NOT NULL,
	`condition_ref` text NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`character_id`, `condition_ref`),
	FOREIGN KEY (`character_id`) REFERENCES `characters`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `character_conditions_character_idx` ON `character_conditions` (`character_id`);--> statement-breakpoint
CREATE TABLE `character_proficiencies` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`character_id` text NOT NULL,
	`kind` text NOT NULL,
	`ref` text NOT NULL,
	`level` text DEFAULT 'proficient' NOT NULL,
	`source` text NOT NULL,
	FOREIGN KEY (`character_id`) REFERENCES `characters`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `character_proficiencies_character_idx` ON `character_proficiencies` (`character_id`);--> statement-breakpoint
CREATE TABLE `character_spells` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`character_id` text NOT NULL,
	`spell_ref` text NOT NULL,
	`class_ref` text NOT NULL,
	`prepared` integer DEFAULT 0 NOT NULL,
	`always_prepared` integer DEFAULT 0 NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	FOREIGN KEY (`character_id`) REFERENCES `characters`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `character_spells_character_idx` ON `character_spells` (`character_id`);--> statement-breakpoint
CREATE TABLE `characters` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`campaign_id` text,
	`name` text NOT NULL,
	`race_ref` text,
	`subrace_ref` text,
	`background_ref` text,
	`custom_background` text,
	`alignment` text,
	`xp` integer DEFAULT 0 NOT NULL,
	`str` integer DEFAULT 10 NOT NULL,
	`dex` integer DEFAULT 10 NOT NULL,
	`con` integer DEFAULT 10 NOT NULL,
	`int` integer DEFAULT 10 NOT NULL,
	`wis` integer DEFAULT 10 NOT NULL,
	`cha` integer DEFAULT 10 NOT NULL,
	`ability_method` text DEFAULT 'manual' NOT NULL,
	`hp_current` integer DEFAULT 0 NOT NULL,
	`hp_temp` integer DEFAULT 0 NOT NULL,
	`hp_max_override` integer,
	`death_success` integer DEFAULT 0 NOT NULL,
	`death_fail` integer DEFAULT 0 NOT NULL,
	`inspiration` integer DEFAULT 0 NOT NULL,
	`exhaustion` integer DEFAULT 0 NOT NULL,
	`concentration_spell_ref` text,
	`cp` integer DEFAULT 0 NOT NULL,
	`sp` integer DEFAULT 0 NOT NULL,
	`ep` integer DEFAULT 0 NOT NULL,
	`gp` integer DEFAULT 0 NOT NULL,
	`pp` integer DEFAULT 0 NOT NULL,
	`portrait_uri` text,
	`appearance_notes` text DEFAULT '' NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`campaign_id`) REFERENCES `campaigns`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `characters_campaign_idx` ON `characters` (`campaign_id`);--> statement-breakpoint
CREATE TABLE `combatants` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`encounter_id` text NOT NULL,
	`kind` text NOT NULL,
	`ref` text,
	`name` text NOT NULL,
	`initiative` real,
	`init_bonus` integer DEFAULT 0 NOT NULL,
	`hp_current` integer DEFAULT 0 NOT NULL,
	`hp_max` integer DEFAULT 0 NOT NULL,
	`hp_temp` integer DEFAULT 0 NOT NULL,
	`ac` integer DEFAULT 10 NOT NULL,
	`conditions` text DEFAULT '[]' NOT NULL,
	`hidden` integer DEFAULT 0 NOT NULL,
	`sort` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`encounter_id`) REFERENCES `encounters`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `combatants_encounter_idx` ON `combatants` (`encounter_id`);--> statement-breakpoint
CREATE TABLE `encounters` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`campaign_id` text,
	`name` text NOT NULL,
	`round` integer DEFAULT 1 NOT NULL,
	`turn_index` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'setup' NOT NULL,
	FOREIGN KEY (`campaign_id`) REFERENCES `campaigns`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `encounters_campaign_idx` ON `encounters` (`campaign_id`);--> statement-breakpoint
CREATE TABLE `homebrew` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`kind` text NOT NULL,
	`name` text NOT NULL,
	`data` text NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE TABLE `inventory_items` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`character_id` text NOT NULL,
	`item_ref` text,
	`custom_name` text,
	`quantity` integer DEFAULT 1 NOT NULL,
	`weight_each_override` real,
	`equipped` integer DEFAULT 0 NOT NULL,
	`attuned` integer DEFAULT 0 NOT NULL,
	`container_id` text,
	`notes` text DEFAULT '' NOT NULL,
	`sort` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`character_id`) REFERENCES `characters`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`container_id`) REFERENCES `inventory_items`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `inventory_items_character_idx` ON `inventory_items` (`character_id`);--> statement-breakpoint
CREATE INDEX `inventory_items_container_idx` ON `inventory_items` (`container_id`);--> statement-breakpoint
CREATE TABLE `modifiers` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`character_id` text NOT NULL,
	`target` text NOT NULL,
	`op` text NOT NULL,
	`value` integer NOT NULL,
	`source_label` text DEFAULT '' NOT NULL,
	`source_ref` text,
	`active` integer DEFAULT 1 NOT NULL,
	FOREIGN KEY (`character_id`) REFERENCES `characters`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `modifiers_character_idx` ON `modifiers` (`character_id`);--> statement-breakpoint
CREATE TABLE `notes` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`character_id` text,
	`campaign_id` text,
	`title` text DEFAULT '' NOT NULL,
	`body` text DEFAULT '' NOT NULL,
	`tags` text DEFAULT '[]' NOT NULL,
	`session_date` text,
	`pinned` integer DEFAULT 0 NOT NULL,
	`deleted_at` integer,
	FOREIGN KEY (`character_id`) REFERENCES `characters`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`campaign_id`) REFERENCES `campaigns`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `notes_character_idx` ON `notes` (`character_id`);--> statement-breakpoint
CREATE INDEX `notes_campaign_idx` ON `notes` (`campaign_id`);--> statement-breakpoint
CREATE TABLE `resources` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`character_id` text NOT NULL,
	`key` text NOT NULL,
	`name` text NOT NULL,
	`max_override` integer,
	`current` integer DEFAULT 0 NOT NULL,
	`reset_on` text DEFAULT 'long' NOT NULL,
	`source_ref` text,
	`sort` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`character_id`) REFERENCES `characters`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `resources_character_idx` ON `resources` (`character_id`);--> statement-breakpoint
CREATE TABLE `roll_history` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`expression` text NOT NULL,
	`label` text DEFAULT '' NOT NULL,
	`result` text NOT NULL,
	`total` integer NOT NULL,
	`character_id` text,
	FOREIGN KEY (`character_id`) REFERENCES `characters`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `roll_history_character_idx` ON `roll_history` (`character_id`);--> statement-breakpoint
CREATE TABLE `spell_slot_usage` (
	`character_id` text NOT NULL,
	`kind` text NOT NULL,
	`slot_level` integer NOT NULL,
	`used` integer DEFAULT 0 NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`character_id`, `kind`, `slot_level`),
	FOREIGN KEY (`character_id`) REFERENCES `characters`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `spell_slot_usage_character_idx` ON `spell_slot_usage` (`character_id`);