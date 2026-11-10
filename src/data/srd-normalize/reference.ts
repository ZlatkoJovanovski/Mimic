import type * as t from '@/db/srd/schema';

import { idx, joinDesc, rec, str, strOrNull, toJson } from './util';
import type { Row } from './types';

const base = (raw: Record<string, unknown>) => ({
  index: str(raw.index),
  name: str(raw.name),
  source: 'srd-5.1',
  data: toJson(raw),
});

export const normalizeAbilityScores = (raw: unknown[]): Row<typeof t.abilityScores>[] =>
  raw.map((r) => {
    const o = rec(r);
    return { ...base(o), fullName: strOrNull(o.full_name), desc: joinDesc(o.desc) || null };
  });

export const normalizeSkills = (raw: unknown[]): Row<typeof t.skills>[] =>
  raw.map((r) => {
    const o = rec(r);
    return { ...base(o), ability: idx(o.ability_score), desc: joinDesc(o.desc) || null };
  });

export const normalizeConditions = (raw: unknown[]): Row<typeof t.conditions>[] =>
  raw.map((r) => {
    const o = rec(r);
    return { ...base(o), desc: joinDesc(o.desc) };
  });

export const normalizeDamageTypes = (raw: unknown[]): Row<typeof t.damageTypes>[] =>
  raw.map((r) => {
    const o = rec(r);
    return { ...base(o), desc: joinDesc(o.desc) || null };
  });

export const normalizeMagicSchools = (raw: unknown[]): Row<typeof t.magicSchools>[] =>
  raw.map((r) => {
    const o = rec(r);
    return { ...base(o), desc: joinDesc(o.desc) || null };
  });

export const normalizeLanguages = (raw: unknown[]): Row<typeof t.languages>[] =>
  raw.map((r) => {
    const o = rec(r);
    return { ...base(o), type: strOrNull(o.type), script: strOrNull(o.script) };
  });

export const normalizeProficiencies = (raw: unknown[]): Row<typeof t.proficiencies>[] =>
  raw.map((r) => {
    const o = rec(r);
    return { ...base(o), type: str(o.type), refIndex: idx(o.reference) || null };
  });

export const normalizeWeaponProperties = (raw: unknown[]): Row<typeof t.weaponProperties>[] =>
  raw.map((r) => {
    const o = rec(r);
    return { ...base(o), desc: joinDesc(o.desc) || null };
  });

export const normalizeAlignments = (raw: unknown[]): Row<typeof t.alignments>[] =>
  raw.map((r) => {
    const o = rec(r);
    return { ...base(o), abbreviation: strOrNull(o.abbreviation), desc: joinDesc(o.desc) || null };
  });

export const normalizeEquipmentCategories = (raw: unknown[]): Row<typeof t.equipmentCategories>[] =>
  raw.map((r) => base(rec(r)));
