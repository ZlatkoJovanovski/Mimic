/** Manual modifiers: what the user can pick and how the form is validated. Pure. */
import { z } from 'zod';

import { ABILITY_KEYS } from '@/domain/enums';
import { SKILL_INDEXES } from '@/rules/skills';

export interface TargetGroup {
  id: string;
  label: string;
  /** Targets in this group; a single target means no second choice is needed. */
  targets: { value: string; label: string }[];
}

const abilityTargets = (prefix: string) =>
  ABILITY_KEYS.map((a) => ({ value: `${prefix}:${a}`, label: a.toUpperCase() }));

export const TARGET_GROUPS: TargetGroup[] = [
  { id: 'ac', label: 'Armor class', targets: [{ value: 'ac', label: 'Armor class' }] },
  { id: 'speed', label: 'Speed', targets: [{ value: 'speed', label: 'Speed' }] },
  {
    id: 'initiative',
    label: 'Initiative',
    targets: [{ value: 'initiative', label: 'Initiative' }],
  },
  { id: 'hp_max', label: 'Max HP', targets: [{ value: 'hp_max', label: 'Maximum hit points' }] },
  { id: 'attack', label: 'Attack rolls', targets: [{ value: 'attack', label: 'Attack rolls' }] },
  { id: 'damage', label: 'Damage', targets: [{ value: 'damage', label: 'Damage rolls' }] },
  {
    id: 'spell_dc',
    label: 'Spell save DC',
    targets: [{ value: 'spell_dc', label: 'Spell save DC' }],
  },
  {
    id: 'spell_attack',
    label: 'Spell attack',
    targets: [{ value: 'spell_attack', label: 'Spell attack' }],
  },
  {
    id: 'save',
    label: 'Saving throw',
    targets: [{ value: 'save:all', label: 'All saves' }, ...abilityTargets('save')],
  },
  { id: 'ability', label: 'Ability score', targets: abilityTargets('ability') },
  { id: 'check', label: 'Ability check', targets: abilityTargets('check') },
  {
    id: 'skill',
    label: 'Skill',
    targets: SKILL_INDEXES.map((s) => ({ value: `skill:${s}`, label: s })),
  },
];

export const ALL_TARGETS: string[] = TARGET_GROUPS.flatMap((g) => g.targets.map((t) => t.value));

/** Targets that can carry bonus dice: they are rolled together with the attack or damage. */
export const DICE_TARGETS = ['attack', 'damage'];
const BONUS_DICE = /^[1-9]\d?d(?:4|6|8|10|12|20|100)$/;

export const modifierFormSchema = z
  .object({
    target: z.string().refine((t) => ALL_TARGETS.includes(t), 'Choose what this changes'),
    op: z.enum(['add', 'set', 'min']),
    value: z.number().int().min(-99, 'Too small').max(99, 'Too large'),
    label: z.string().trim().min(1, 'Give it a name').max(60, 'Name is too long'),
    /** Bonus dice instead of a flat value, such as "1d4". Only for attack and damage rolls. */
    dice: z.string().trim().toLowerCase().regex(BONUS_DICE, 'Use dice like 1d4 or 2d6').optional(),
  })
  .refine((f) => !f.dice || (DICE_TARGETS.includes(f.target) && f.op === 'add'), {
    message: 'Dice can only be added to attack or damage rolls',
    path: ['dice'],
  });
export type ModifierForm = z.infer<typeof modifierFormSchema>;

/** The group a target belongs to, for showing the right second row of choices. */
export const groupOf = (target: string): TargetGroup | undefined =>
  TARGET_GROUPS.find((g) => g.targets.some((t) => t.value === target));

export const OP_LABELS: Record<ModifierForm['op'], string> = {
  add: 'Add or subtract',
  set: 'Set to',
  min: 'At least',
};
