/** Pure helpers for "choose N" prompts used throughout the wizard. */
import type { Choice } from '@/domain/srd';

/** True when exactly `choose` distinct, valid options are picked. */
export function choiceComplete(choice: Choice, picked: string[] | undefined): boolean {
  const p = picked ?? [];
  const valid = new Set(choice.options.map((o) => o.ref));
  return p.length === choice.choose && new Set(p).size === p.length && p.every((r) => valid.has(r));
}

/**
 * Toggle an option. With choose = 1 the pick is replaced; with more, picks are added up to the limit
 * and tapping a picked option removes it. Unknown options are ignored.
 */
export function togglePick(choice: Choice, picked: string[], ref: string): string[] {
  if (!choice.options.some((o) => o.ref === ref)) return picked;
  if (choice.choose === 1) return picked[0] === ref ? [] : [ref];
  if (picked.includes(ref)) return picked.filter((r) => r !== ref);
  return picked.length >= choice.choose ? picked : [...picked, ref];
}

/** Options that cannot be picked because another prompt already took them (e.g. a skill twice). */
export function isTaken(ref: string, taken: ReadonlySet<string>): boolean {
  return taken.has(ref);
}

/**
 * Pick the first `choose` options that are not taken, preferring `prefer` order when given.
 * Returns fewer picks when there are not enough free options.
 */
export function autoPick(
  choice: Choice,
  taken: ReadonlySet<string> = new Set(),
  prefer: string[] = [],
): string[] {
  const free = choice.options.filter((o) => !taken.has(o.ref));
  const ordered = [
    ...prefer
      .map((p) => free.find((o) => o.ref === p))
      .filter((o): o is (typeof free)[number] => !!o),
    ...free.filter((o) => !prefer.includes(o.ref)),
  ];
  return ordered.slice(0, choice.choose).map((o) => o.ref);
}

/** Refs already chosen across several prompts, used to stop skill proficiencies overlapping. */
export function pickedRefs(choices: Record<string, string[]>, ids: string[]): Set<string> {
  return new Set(ids.flatMap((id) => choices[id] ?? []));
}

/** Prompts that still need an answer. */
export const incompleteChoices = (choices: Choice[], answers: Record<string, string[]>): Choice[] =>
  choices.filter((c) => !choiceComplete(c, answers[c.id]));
