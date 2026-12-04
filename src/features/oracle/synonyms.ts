/**
 * Words people use that the rules text does not: abbreviations, table slang and plain-language
 * descriptions, each mapped to the words the SRD actually uses. Hand-written and small on purpose.
 * Keys are lowercase; a key can be several words ("temp hp"). Values are the words to search for
 * as well as the key.
 */
export const SYNONYMS: Record<string, string[]> = {
  // Rules phrases that only mean something together.
  'critical hit': ['critical hit'],
  'saving throw': ['saving throw'],
  'saving throws': ['saving throw'],
  'spell slot': ['spell slot'],
  'spell save dc': ['spell save dc'],
  'bonus action': ['bonus action'],
  'armor class': ['armor class'],
  'hit points': ['hit points'],
  'long rest': ['long rest'],
  'short rest': ['short rest'],
  'ability check': ['ability check'],
  'attack roll': ['attack roll'],
  'opportunity attack': ['opportunity attack'],
  'proficiency bonus': ['proficiency bonus'],
  'temporary hit points': ['temporary hit points'],
  'magic item': ['magic item'],
  'magic items': ['magic item'],

  aoo: ['opportunity attack'],
  oa: ['opportunity attack'],
  'attack of opportunity': ['opportunity attack'],
  'attacks of opportunity': ['opportunity attack'],
  ac: ['armor class'],
  hp: ['hit points'],
  'temp hp': ['temporary hit points'],
  thp: ['temporary hit points'],
  dc: ['difficulty class'],
  pb: ['proficiency bonus'],
  crit: ['critical hit'],
  crits: ['critical hit'],
  nat20: ['critical hit'],
  adv: ['advantage'],
  disadv: ['disadvantage'],
  dis: ['disadvantage'],
  sr: ['short rest'],
  lr: ['long rest'],
  xp: ['experience points'],
  cr: ['challenge rating'],
  aoe: ['area of effect'],
  dmg: ['damage'],
  str: ['strength'],
  dex: ['dexterity'],
  con: ['constitution'],
  int: ['intelligence'],
  wis: ['wisdom'],
  cha: ['charisma'],
  twf: ['two-weapon fighting'],
  'dual wield': ['two-weapon fighting'],
  'dual wielding': ['two-weapon fighting'],
  'two weapon fighting': ['two-weapon fighting'],
  'two weapons': ['two-weapon fighting'],
  'death save': ['death saving throws'],
  'death saves': ['death saving throws'],
  dying: ['death saving throws', 'unconscious'],
  'knocked out': ['unconscious'],
  'knocked unconscious': ['unconscious'],
  'at 0 hp': ['dropping to 0 hit points'],
  'zero hp': ['dropping to 0 hit points'],
  upcast: ['at higher levels', 'spell slot'],
  upcasting: ['at higher levels', 'spell slot'],
  'higher level': ['at higher levels'],
  'spell slots': ['spell slot'],
  'spell save': ['spell save DC'],
  'spell attack': ['spell attack modifier'],
  concentrating: ['concentration'],
  rez: ['revivify', 'raise dead'],
  resurrect: ['raise dead', 'resurrection'],
  heal: ['regain hit points', 'healing'],
  healing: ['regain hit points'],
  'initiative order': ['initiative'],
  surprised: ['surprise'],
  hide: ['hiding', 'stealth'],
  sneak: ['stealth', 'hiding'],
  invisible: ['invisible', 'invisibility'],
  flying: ['flying', 'fly speed'],
  swim: ['swimming'],
  climb: ['climbing'],
  jump: ['jumping', 'long jump', 'high jump'],
  fall: ['falling'],
  'fall damage': ['falling'],
  drown: ['suffocating'],
  drowning: ['suffocating'],
  'hold breath': ['suffocating'],
  carry: ['carrying capacity'],
  lift: ['carrying capacity', 'push drag lift'],
  encumbered: ['encumbrance'],
  'long jump': ['jumping'],
  'bonus action spell': ['bonus action', 'casting a spell'],
  'cover bonus': ['cover'],
  'half cover': ['cover'],
  'three quarters cover': ['cover'],
  'difficult terrain': ['difficult terrain'],
  prone: ['prone'],
  grapple: ['grappled', 'grappling'],
  shove: ['shoving a creature'],
  mounted: ['mounted combat'],
  riding: ['mounted combat'],
  underwater: ['underwater combat'],
  'short sword': ['shortsword'],
  'sneak attack': ['sneak attack'],
  inspiration: ['inspiration'],
  attune: ['attunement'],
  attuned: ['attunement'],
  'multi class': ['multiclassing'],
  multiclass: ['multiclassing'],
  'level up': ['advancement', 'experience points'],
  leveling: ['advancement', 'experience points'],
};

/** Words that carry no meaning for a rules search ("how do I ...", "can you ..."). */
export const STOPWORDS = new Set(
  (
    'a an and are as at be been but by can could did do does doing done for from get gets got had has ' +
    'have having how i if in into is it its me my of on or our should so some than that the their them ' +
    'then there these they this those to was we were what when where which who whom why will with would ' +
    'you your yours just really very also any anything every each about around ' +
    'happen happens tell explain rule rules work works say says allowed able need needs ' +
    'make makes take takes use uses using while during after before does ' +
    'mean means meaning many much give gives one two three kind type'
  ).split(/\s+/),
);

/** Words too common in the rules to say what a question is about. They count less. */
export const GENERIC = new Set([
  'cast',
  'spell',
  'creature',
  'target',
  'turn',
  'roll',
  'check',
  'attack',
]);

/** Words that only say what kind of entry is wanted ("the poisoned condition"); not searched for. */
export const KIND_ONLY = new Set([
  'condition',
  'conditions',
  'feat',
  'feats',
  'item',
  'items',
  'feature',
  'features',
]);

/** Words that hint at the kind of entry wanted: [stem, kind]. */
export const KIND_HINTS: [string, string][] = [
  ['cast', 'spell'],
  ['spell', 'spell'],
  ['cantrip', 'spell'],
  ['ritual', 'spell'],
  ['condition', 'condition'],
  ['feat', 'feat'],
  ['attun', 'magic-item'],
  ['magic', 'magic-item'],
  ['item', 'magic-item'],
  ['class', 'feature'],
  ['feature', 'feature'],
  ['subclass', 'feature'],
  ['rage', 'feature'],
];
