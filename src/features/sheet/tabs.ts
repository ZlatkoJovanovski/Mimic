export const SHEET_TABS = [
  'overview',
  'skills',
  'combat',
  'spells',
  'inventory',
  'features',
  'notes',
] as const;
export type SheetTab = (typeof SHEET_TABS)[number];

/** The `?tab=` search parameter, falling back to the overview for anything unknown. */
export function parseTab(value: string | string[] | undefined): SheetTab {
  const v = Array.isArray(value) ? value[0] : value;
  return (SHEET_TABS as readonly string[]).includes(v ?? '') ? (v as SheetTab) : 'overview';
}
