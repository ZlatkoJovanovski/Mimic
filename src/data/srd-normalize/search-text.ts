/** Rows for the `srd_search` FTS5 table: (kind, ref, name, body). */
export interface SearchRow {
  kind: string;
  ref: string;
  name: string;
  body: string;
}

/** Strip Markdown noise so it does not pollute search. */
export function plainText(md: string): string {
  return md
    .replace(/[#*_`>|]/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

interface Searchable {
  index: string;
  name: string;
  desc?: string | null;
}

export function toSearchRows(kind: string, rows: Searchable[]): SearchRow[] {
  return rows.map((r) => ({ kind, ref: r.index, name: r.name, body: plainText(r.desc ?? '') }));
}
