import { z } from 'zod';

import { contentRefSchema } from '@/domain/content-ref';
import { ABILITY_METHODS } from '@/domain/enums';
import { isStandardArray, validatePointBuy } from '@/rules/point-buy';
import { level1SpellPicks } from '@/rules/spell-limits';

import { incompleteChoices } from './choices';
import type { ClassCreationData, CreationDraft, RaceCreationData } from './draft';

const score = z.number().int();

export const basicsSchema = z.object({
  mode: z.enum(['quick', 'guided']),
  name: z.string().trim().min(1, 'Name is required').max(80, 'Name is too long'),
});

export const raceStepSchema = (requiresSubrace: boolean) =>
  z
    .object({ raceRef: contentRefSchema, subraceRef: contentRefSchema.nullable() })
    .refine((d) => !requiresSubrace || d.subraceRef !== null, {
      path: ['subraceRef'],
      message: 'Choose a subrace',
    });

export const classStepSchema = (requiresSubclass: boolean) =>
  z
    .object({ classRef: contentRefSchema, subclassRef: contentRefSchema.nullable() })
    .refine((d) => !requiresSubclass || d.subclassRef !== null, {
      path: ['subclassRef'],
      message: 'Choose a subclass',
    });

const abilityObject = z.object({
  str: score,
  dex: score,
  con: score,
  int: score,
  wis: score,
  cha: score,
});

export const abilitiesStepSchema = z
  .object({ abilityMethod: z.enum(ABILITY_METHODS), abilities: abilityObject })
  .superRefine((d, ctx) => {
    const issue = (message: string) =>
      ctx.addIssue({ code: 'custom', path: ['abilities'], message });
    switch (d.abilityMethod) {
      case 'point-buy': {
        const r = validatePointBuy(d.abilities);
        if (!r.valid) r.errors.forEach(issue);
        break;
      }
      case 'standard-array':
        if (!isStandardArray(d.abilities)) issue('Use each of 15, 14, 13, 12, 10 and 8 once');
        break;
      case 'roll':
        if (Object.values(d.abilities).some((s) => s < 3 || s > 18))
          issue('Rolled scores are between 3 and 18');
        break;
      case 'manual':
        if (Object.values(d.abilities).some((s) => s < 1 || s > 30))
          issue('Scores are between 1 and 30');
        break;
    }
  });

export const customBackgroundSchema = z.object({
  name: z.string().trim().min(1, 'Background name is required').max(80),
  skills: z.array(z.string()).max(2, 'A background gives two skills'),
  tools: z.array(z.string()),
  languages: z.array(z.string()),
  feature: z.string(),
});

export const backgroundStepSchema = z
  .object({
    backgroundRef: contentRefSchema.nullable(),
    customBackground: customBackgroundSchema.nullable(),
  })
  .refine((d) => d.backgroundRef !== null || d.customBackground !== null, {
    path: ['backgroundRef'],
    message: 'Choose a background or create your own',
  });

export type WizardStep =
  'basics' | 'race' | 'class' | 'abilities' | 'background' | 'skills' | 'spells';

export interface DraftIssue {
  step: WizardStep;
  message: string;
}

export interface ValidationContext {
  cls: ClassCreationData | null;
  race: RaceCreationData | null;
}

/** All problems that stop a draft from becoming a character, grouped by wizard step. */
export function draftIssues(draft: CreationDraft, ctx: ValidationContext): DraftIssue[] {
  const issues: DraftIssue[] = [];
  const add = (
    step: WizardStep,
    result: { success: boolean; error?: { issues: { message: string }[] } },
  ) => {
    if (!result.success)
      result.error?.issues.forEach((i) => issues.push({ step, message: i.message }));
  };

  add('basics', basicsSchema.safeParse({ mode: draft.mode, name: draft.name }));
  add(
    'race',
    raceStepSchema((ctx.race?.subraces.length ?? 0) > 0).safeParse({
      raceRef: draft.raceRef,
      subraceRef: draft.subraceRef,
    }),
  );
  add(
    'class',
    classStepSchema((ctx.cls?.level1Subclasses.length ?? 0) > 0).safeParse({
      classRef: draft.classRef,
      subclassRef: draft.subclassRef,
    }),
  );
  add(
    'abilities',
    abilitiesStepSchema.safeParse({
      abilityMethod: draft.abilityMethod,
      abilities: draft.abilities,
    }),
  );
  if (draft.mode === 'guided') {
    add(
      'background',
      backgroundStepSchema.safeParse({
        backgroundRef: draft.backgroundRef,
        customBackground: draft.customBackground,
      }),
    );
  }

  if (ctx.cls) {
    const prompts = [...ctx.cls.proficiencyChoices, ...ctx.cls.featureChoices];
    if (ctx.race?.abilityBonusChoice) prompts.push(ctx.race.abilityBonusChoice);
    if (ctx.race?.languageChoice) prompts.push(ctx.race.languageChoice);
    for (const c of incompleteChoices(prompts, draft.choices)) {
      issues.push({ step: 'skills', message: c.desc ?? `Choose ${c.choose}` });
    }

    const picks = level1SpellPicks({
      classIndex: ctx.cls.index,
      cantripsKnown: ctx.cls.cantripsKnown,
      spellsKnown: ctx.cls.spellsKnown,
      slots: ctx.cls.slots,
      abilityMod: 0,
    });
    if (picks.style && draft.cantrips.length !== picks.cantrips) {
      issues.push({ step: 'spells', message: `Choose ${picks.cantrips} cantrips` });
    }
  }
  return issues;
}
