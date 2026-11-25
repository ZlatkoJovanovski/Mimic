import type * as t from '@/db/srd/schema';
import type { MulticlassPrereqs, StartingEquipment } from '@/domain/srd';

import { normalizeChoice } from './choices';
import type { Row } from './types';
import { arr, idx, idxs, joinDesc, num, numOrNull, rec, str, strOrNull, toJson, type Warn } from './util';

const base = (o: Record<string, unknown>) => ({
  index: str(o.index),
  name: str(o.name),
  source: 'srd-5.1',
  data: toJson(o),
});

function startingEquipment(id: string, o: Record<string, unknown>, warn: Warn): StartingEquipment {
  return {
    fixed: arr(o.starting_equipment).map((e) => ({
      ref: idx(rec(e).equipment),
      count: num(rec(e).quantity, 1),
    })),
    choices: arr(o.starting_equipment_options)
      .map((c, i) => normalizeChoice(`class:${id}:equipment:${i}`, c, warn))
      .filter((c) => c !== null),
  };
}

function multiclass(o: unknown): MulticlassPrereqs {
  const m = rec(o);
  const fromOptions = arr(rec(rec(m.prerequisite_options).from).options);
  const direct = arr(m.prerequisites);
  const entries = fromOptions.length > 0 ? fromOptions : direct;
  return {
    choose: fromOptions.length > 0 ? num(rec(m.prerequisite_options).choose, 1) : 0,
    abilities: entries.map((e) => ({
      ability: idx(rec(e).ability_score),
      min: num(rec(e).minimum_score),
    })),
    proficiencies: idxs(m.proficiencies),
    proficiencyChoices: arr(m.proficiency_choices)
      .map((c) => ({
        choose: num(rec(c).choose, 1),
        from: arr(rec(rec(c).from).options)
          .map((opt) => idx(rec(opt).item))
          .filter((i) => i !== ''),
      }))
      .filter((c) => c.from.length > 0),
  };
}

export function normalizeClasses(raw: unknown[], warn: Warn): Row<typeof t.classes>[] {
  return raw.map((r) => {
    const o = rec(r);
    const id = str(o.index);
    return {
      ...base(o),
      hitDie: num(o.hit_die, 8),
      savingThrows: idxs(o.saving_throws),
      proficiencyIndexes: idxs(o.proficiencies),
      proficiencyChoices: arr(o.proficiency_choices)
        .map((c, i) => normalizeChoice(`class:${id}:proficiencies:${i}`, c, warn))
        .filter((c) => c !== null),
      spellcastingAbility: idx(rec(o.spellcasting).spellcasting_ability) || null,
      startingEquipment: startingEquipment(id, o, warn),
      multiclassPrereqs: multiclass(o.multi_classing),
    };
  });
}

export function normalizeSubclasses(raw: unknown[]): Row<typeof t.subclasses>[] {
  return raw.map((r) => {
    const o = rec(r);
    return { ...base(o), classIndex: idx(o.class) };
  });
}

/** Class and subclass features. A feature's player choice lives under `feature_specific.*_options`. */
export function normalizeFeatures(raw: unknown[], warn: Warn): Row<typeof t.features>[] {
  return raw.map((r) => {
    const o = rec(r);
    const id = str(o.index);
    const specific = rec(o.feature_specific);
    const key = Object.keys(specific).find((k) => k.endsWith('_options'));
    return {
      ...base(o),
      classIndex: idx(o.class) || null,
      subclassIndex: idx(o.subclass) || null,
      level: numOrNull(o.level),
      desc: joinDesc(o.desc),
      choice: key ? normalizeChoice(`feature:${id}:${key}`, specific[key], warn) : null,
    };
  });
}

export function normalizeBackgrounds(raw: unknown[], warn: Warn): Row<typeof t.backgrounds>[] {
  return raw.map((r) => {
    const o = rec(r);
    const id = str(o.index);
    const feature = rec(o.feature);
    return {
      ...base(o),
      skillProficiencies: idxs(o.starting_proficiencies),
      languageChoice: normalizeChoice(`background:${id}:language`, o.language_options, warn),
      desc: [strOrNull(feature.name), joinDesc(feature.desc)].filter(Boolean).join('\n\n') || null,
    };
  });
}

export function normalizeFeats(raw: unknown[]): Row<typeof t.feats>[] {
  return raw.map((r) => {
    const o = rec(r);
    return { ...base(o), prerequisites: arr(o.prerequisites), desc: joinDesc(o.desc) };
  });
}
