/** Shared, UI-free types for SRD content. */

export interface ChoiceOption {
  /** Content ref or key, e.g. "skill-athletics", "str", "category:martial-weapons". */
  ref: string;
  label: string;
  /** Set for a nested "choose N of these" option (e.g. one tool type, then which tool). */
  choose?: number;
  options?: ChoiceOption[];
  /** Quantity for equipment options ("2 x Handaxe" has count 2). */
  count?: number;
  /** For a bundle of items ("a longbow and 20 arrows"): each item with its quantity. */
  items?: { ref: string; count: number }[];
}

/** A normalised "choose N from these options" prompt (proficiencies, ability bonuses, equipment...). */
export interface Choice {
  /** Deterministic key, e.g. "class:fighter:proficiencies:0". Used as a character_choices key. */
  id: string;
  choose: number;
  desc?: string;
  options: ChoiceOption[];
}

export interface FixedItem {
  ref: string;
  count: number;
}

export interface StartingEquipment {
  fixed: FixedItem[];
  choices: Choice[];
}

export interface MulticlassPrereqs {
  /** Number of the listed ability minimums that must be met (0 = all listed are required). */
  choose: number;
  abilities: { ability: string; min: number }[];
  proficiencies: string[];
  /** Skill proficiencies chosen when taking a first level in the class (Bard, Ranger, Rogue). */
  proficiencyChoices?: { choose: number; from: string[] }[];
}
