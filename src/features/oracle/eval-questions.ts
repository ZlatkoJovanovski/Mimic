/**
 * Hand-written test questions for the rules oracle, each with the entries ("kind:ref") that answer
 * it. Used by oracle.test.ts to measure how often the right entry is found (recall at 1, 3 and 5).
 * Worded the way a player would ask, abbreviations and slang included.
 */
export interface EvalQuestion {
  q: string;
  /** Any of these entries counts as a correct answer. */
  answers: string[];
}

export const EVAL_QUESTIONS: EvalQuestion[] = [
  { q: 'How does grappling work?', answers: ['condition:grappled', 'rule:making-an-attack'] },
  { q: 'What does the prone condition do?', answers: ['condition:prone'] },
  {
    q: 'Can I make an AoO when someone moves away?',
    answers: ['rule:making-an-attack', 'rule:movement-and-position'],
  },
  { q: 'What is advantage and disadvantage?', answers: ['rule:advantage-and-disadvantage'] },
  { q: 'How many death saves do I make?', answers: ['rule:damage-and-healing'] },
  { q: 'What happens when I drop to 0 hit points?', answers: ['rule:damage-and-healing'] },
  { q: 'How does a long rest work?', answers: ['rule:resting'] },
  { q: 'How long is a short rest?', answers: ['rule:resting'] },
  { q: 'What does it mean to be frightened?', answers: ['condition:frightened'] },
  { q: 'What is the paralyzed condition?', answers: ['condition:paralyzed'] },
  { q: 'What does stunned mean?', answers: ['condition:stunned'] },
  { q: 'How does cover work?', answers: ['rule:cover'] },
  { q: 'Do I get bonus to AC from half cover?', answers: ['rule:cover'] },
  { q: 'What is the rule for concentrating on spells?', answers: ['rule:casting-a-spell'] },
  { q: 'Can I cast two spells in one turn?', answers: ['rule:casting-a-spell'] },
  { q: 'How do ritual spells work?', answers: ['rule:casting-a-spell'] },
  { q: 'How does attunement work for magic items?', answers: ['rule:attunement'] },
  { q: 'How many items can I attune to?', answers: ['rule:attunement'] },
  { q: 'What happens if I am underwater and fighting?', answers: ['rule:underwater-combat'] },
  { q: 'How does mounted combat work?', answers: ['rule:mounted-combat'] },
  { q: 'What is the proficiency bonus?', answers: ['rule:proficiency-bonus'] },
  { q: 'How do saving throws work?', answers: ['rule:saving-throws'] },
  { q: 'How do I make an ability check?', answers: ['rule:ability-checks'] },
  { q: 'How does initiative work?', answers: ['rule:the-order-of-combat'] },
  { q: 'What is a surprise round?', answers: ['rule:the-order-of-combat'] },
  { q: 'What actions can I take in combat?', answers: ['rule:actions-in-combat'] },
  { q: 'How does the Dash action work?', answers: ['rule:actions-in-combat'] },
  { q: 'What does the Disengage action do?', answers: ['rule:actions-in-combat'] },
  { q: 'How does two weapon fighting work?', answers: ['rule:making-an-attack'] },
  { q: 'How do I hide?', answers: ['rule:actions-in-combat', 'rule:using-each-ability'] },
  { q: 'How does difficult terrain affect movement?', answers: ['rule:movement-and-position'] },
  { q: 'What happens with falling damage?', answers: ['rule:the-environment'] },
  { q: 'How does suffocating work?', answers: ['rule:the-environment'] },
  { q: 'How far can I jump?', answers: ['rule:using-each-ability'] },
  { q: 'What does the exhaustion condition do?', answers: ['condition:exhaustion'] },
  { q: 'What is the poisoned condition?', answers: ['condition:poisoned'] },
  { q: 'What does restrained mean?', answers: ['condition:restrained'] },
  { q: 'What does invisible do?', answers: ['condition:invisible'] },
  { q: 'What is the incapacitated condition?', answers: ['condition:incapacitated'] },
  { q: 'How does temporary hit points work?', answers: ['rule:damage-and-healing'] },
  { q: 'What is a critical hit?', answers: ['rule:making-an-attack'] },
  { q: 'How does healing work?', answers: ['rule:damage-and-healing'] },
  { q: 'How do I do a spell attack?', answers: ['rule:casting-a-spell'] },
  { q: 'What is a spell save DC?', answers: ['rule:casting-a-spell'] },
  {
    q: 'What happens when I get knocked unconscious?',
    answers: ['condition:unconscious', 'rule:damage-and-healing'],
  },
  { q: 'What does fireball do?', answers: ['spell:fireball'] },
  { q: 'How does the spell Counterspell work?', answers: ['spell:counterspell'] },
  { q: 'What does Bless do?', answers: ['spell:bless'] },
  { q: 'How does cure wounds heal?', answers: ['spell:cure-wounds'] },
  { q: 'What is a Bag of Holding?', answers: ['magic-item:bag-of-holding'] },
  { q: 'What does the grappler feat give me?', answers: ['feat:grappler'] },
];
