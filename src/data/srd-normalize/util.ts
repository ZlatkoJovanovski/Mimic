/** Small typed helpers for reading untrusted JSON without `any`. */

export type Rec = Record<string, unknown>;

export const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
export const rec = (v: unknown): Rec => (isRec(v) ? v : {});
export const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
export const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);
export const strOrNull = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);
export const num = (v: unknown, fallback = 0): number => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return fallback;
};
export const numOrNull = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v)
    ? v
    : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))
      ? Number(v)
      : null;
export const bit = (v: unknown): number => (v === true ? 1 : 0);

/** `index` of a `{index, name, url}` reference object, or ''. */
export const idx = (v: unknown): string => str(rec(v).index);
export const nameOf = (v: unknown): string => str(rec(v).name);
export const idxs = (v: unknown): string[] => arr(v).map(idx).filter((s) => s !== '');

/** Join a description that may be a string or string[] with blank lines. */
export const joinDesc = (v: unknown): string =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').join('\n\n') : str(v);

export const toJson = (v: unknown): string => JSON.stringify(v);

/** Collects non-fatal problems found while normalising; surfaced by the build script. */
export type Warn = (message: string) => void;
