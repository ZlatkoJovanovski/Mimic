import type { Choice, ChoiceOption } from '@/domain/srd';

import { arr, idx, isRec, nameOf, num, rec, str, type Warn } from './util';

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

function optionsFromArray(options: unknown[], warn: Warn, context: string): ChoiceOption[] {
  return options.map((o) => singleOption(o, warn, context)).filter((o): o is ChoiceOption => o !== null);
}

function singleOption(raw: unknown, warn: Warn, context: string): ChoiceOption | null {
  if (typeof raw === 'string') return { ref: raw, label: raw };
  const o = rec(raw);
  switch (str(o.option_type)) {
    case 'reference': {
      const item = rec(o.item);
      return { ref: idx(item), label: nameOf(item), count: 1 };
    }
    case 'counted_reference': {
      const of = rec(o.of);
      const count = num(o.count, 1);
      return {
        ref: idx(of),
        count,
        label: count > 1 ? `${count} x ${nameOf(of)}` : nameOf(of) };
    }
    case 'ability_bonus': {
      const a = rec(o.ability_score);
      return { ref: idx(a), label: `${nameOf(a)} +${num(o.bonus, 1)}` };
    }
    case 'score_prerequisite': {
      const a = rec(o.ability_score);
      return { ref: idx(a), label: `${nameOf(a)} ${num(o.minimum_score)}+` };
    }
    case 'string':
      return { ref: str(o.string), label: str(o.string) };
    case 'choice': {
      const inner = rec(o.choice);
      const from = rec(inner.from);
      // "Any martial weapon": keep it as a category reference.
      const category = rec(from.equipment_category);
      if (idx(category) !== '') {
        return { ref: `category:${idx(category)}`, label: `Any ${nameOf(category).toLowerCase()}` };
      }
      // "Choose N of these": a nested group of options.
      const nested = optionsFromArray(arr(from.options), warn, context);
      if (nested.length > 0) {
        const label = str(inner.desc) || `Choose ${num(inner.choose, 1)}`;
        return { ref: `group:${slug(label)}`, label, choose: num(inner.choose, 1), options: nested };
      }
      warn(`${context}: nested choice has no usable options, skipped`);
      return null;
    }
    case 'multiple': {
      const parts = arr(o.items)
        .map((i) => singleOption(i, warn, context))
        .filter((p): p is ChoiceOption => p !== null);
      if (parts.length === 0) return null;
      return {
        ref: parts.map((p) => p.ref).join('+'),
        label: parts.map((p) => p.label).join(' + '),
        items: parts.flatMap((p) => p.items ?? [{ ref: p.ref, count: p.count ?? 1 }]),
      };
    }
    default:
      warn(`${context}: unsupported option_type "${str(o.option_type)}", skipped`);
      return null;
  }
}

/**
 * Flatten a 5e-database choice (`options_array`, `equipment_category`, `resource_list`)
 * into a `Choice`. Returns null (with a warning) when nothing usable is found.
 */
export function normalizeChoice(id: string, raw: unknown, warn: Warn): Choice | null {
  if (!isRec(raw)) return null;
  const from = rec(raw.from);
  const choose = num(raw.choose, 1);
  const desc = str(raw.desc) || undefined;
  let options: ChoiceOption[] = [];

  switch (str(from.option_set_type)) {
    case 'options_array':
      options = optionsFromArray(arr(from.options), warn, id);
      break;
    case 'equipment_category': {
      const cat = rec(from.equipment_category);
      options = [{ ref: `category:${idx(cat)}`, label: `Any ${nameOf(cat).toLowerCase()}` }];
      break;
    }
    case 'resource_list':
      options = [{ ref: `list:${str(from.resource_list_url)}`, label: 'Any' }];
      break;
    default:
      warn(`${id}: unsupported option_set_type "${str(from.option_set_type)}"`);
  }

  if (options.length === 0) {
    warn(`${id}: choice has no options, skipped`);
    return null;
  }
  return desc ? { id, choose, desc, options } : { id, choose, options };
}
