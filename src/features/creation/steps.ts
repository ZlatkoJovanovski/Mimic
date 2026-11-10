/** Wizard step order for each mode. Pure. */
import type { ClassCreationData, CreationMode } from './draft';

export type StepId =
  | 'index'
  | 'race'
  | 'class'
  | 'abilities'
  | 'background'
  | 'skills'
  | 'equipment'
  | 'spells'
  | 'review';

const QUICK: StepId[] = ['index', 'race', 'class', 'review'];
const GUIDED: StepId[] = [
  'index',
  'race',
  'class',
  'abilities',
  'background',
  'skills',
  'equipment',
  'spells',
  'review',
];

/** True when the class casts spells at level 1, so the spells step applies. */
export const hasSpellStep = (
  cls: Pick<ClassCreationData, 'slots' | 'cantripsKnown'> | null,
): boolean => !!cls && (cls.slots > 0 || cls.cantripsKnown > 0);

/** The steps this character goes through. The spells step is skipped for non-casters. */
export function stepsFor(mode: CreationMode, cls: ClassCreationData | null): StepId[] {
  const steps = mode === 'quick' ? QUICK : GUIDED;
  return steps.filter((s) => s !== 'spells' || hasSpellStep(cls));
}

export const nextStep = (
  mode: CreationMode,
  cls: ClassCreationData | null,
  current: StepId,
): StepId | null => stepsFor(mode, cls)[stepsFor(mode, cls).indexOf(current) + 1] ?? null;

export const previousStep = (
  mode: CreationMode,
  cls: ClassCreationData | null,
  current: StepId,
): StepId | null => {
  const steps = stepsFor(mode, cls);
  const i = steps.indexOf(current);
  return i > 0 ? steps[i - 1]! : null;
};

/** Route of a step inside the app. */
export const stepRoute = (step: StepId): string =>
  step === 'index' ? '/characters/new' : `/characters/new/${step}`;

/** "Step 2 of 4" numbers for the progress line (1-based). */
export function stepPosition(mode: CreationMode, cls: ClassCreationData | null, current: StepId) {
  const steps = stepsFor(mode, cls);
  return { index: steps.indexOf(current) + 1, total: steps.length };
}
