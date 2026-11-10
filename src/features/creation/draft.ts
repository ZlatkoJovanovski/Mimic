import type { ABILITY_METHODS } from '@/domain/enums';
import type { Choice } from '@/domain/srd';
import { defaultPointBuy, type Scores } from '@/rules/point-buy';

export type AbilityMethod = (typeof ABILITY_METHODS)[number];
export type CreationMode = 'quick' | 'guided';

export interface CustomBackground {
  name: string;
  skills: string[];
  tools: string[];
  languages: string[];
  feature: string;
}

export interface EquipmentDraft {
  /** Class starting equipment, starting gold instead, or decide later. */
  mode: 'class' | 'gold' | 'later';
  gold: number;
}

/** Everything the wizard collects. Persisted so it survives the app being closed. */
export interface CreationDraft {
  mode: CreationMode;
  name: string;
  /** Content refs such as "srd:human". */
  raceRef: string | null;
  subraceRef: string | null;
  classRef: string | null;
  subclassRef: string | null;
  backgroundRef: string | null;
  customBackground: CustomBackground | null;
  abilityMethod: AbilityMethod;
  /** Base scores before racial bonuses. */
  abilities: Scores;
  /** Values rolled for the Roll method (six scores), kept so the choice survives leaving the screen. */
  rolledPool: number[];
  /** Answers to Choice prompts, keyed by Choice.id; values are the selected option refs. */
  choices: Record<string, string[]>;
  equipment: EquipmentDraft;
  /** Spell refs, e.g. "srd:fire-bolt". */
  cantrips: string[];
  spells: string[];
}

export const emptyDraft = (): CreationDraft => ({
  mode: 'quick',
  name: '',
  raceRef: null,
  subraceRef: null,
  classRef: null,
  subclassRef: null,
  backgroundRef: null,
  customBackground: null,
  abilityMethod: 'standard-array',
  abilities: defaultPointBuy(),
  rolledPool: [],
  choices: {},
  equipment: { mode: 'class', gold: 0 },
  cantrips: [],
  spells: [],
});

/** What the wizard needs to know about the chosen class (loaded from the SRD). */
export interface ClassCreationData {
  index: string;
  name: string;
  hitDie: number;
  /** Skill and tool proficiency choices ("choose 2 from ..."). */
  proficiencyChoices: Choice[];
  /** Level 1 feature choices such as Fighting Style. */
  featureChoices: Choice[];
  equipmentChoices: Choice[];
  fixedEquipment: { ref: string; count: number }[];
  /** Subclass indexes available at level 1 (empty if the class picks later). */
  level1Subclasses: { index: string; name: string }[];
  spellcastingAbility: string | null;
  cantripsKnown: number;
  /** Spells known at level 1 (casters that prepare spells use a formula instead). */
  spellsKnown: number | null;
  /** First-level spell slots. */
  slots: number;
}

export interface RaceCreationData {
  index: string;
  name: string;
  /** Fixed racial ability bonuses. */
  abilityBonuses: { ability: string; bonus: number }[];
  abilityBonusChoice: Choice | null;
  languageChoice: Choice | null;
  subraces: { index: string; name: string; abilityBonuses: { ability: string; bonus: number }[] }[];
}
