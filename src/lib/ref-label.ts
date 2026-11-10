/** "srd:half-elf" -> "Half Elf". A stopgap for lists until SRD names are looked up. */
export function refLabel(ref: string | null | undefined): string {
  if (!ref) return '';
  const index = ref.replace(/^(srd|hb):/, '').replace(/^.*:/, '');
  return index
    .split('-')
    .filter(Boolean)
    .map((w) => w[0]!.toUpperCase() + w.slice(1))
    .join(' ');
}
