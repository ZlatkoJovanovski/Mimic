import { z } from 'zod';

/**
 * A reference to a piece of content: "srd:<index>" for bundled content (SRD and Open5e),
 * "hb:<id>" for user homebrew. Rows store refs as plain strings.
 */
export type ContentRef = { source: 'srd' | 'hb'; id: string };

const REF = /^(srd|hb):(.+)$/;

export function parseContentRef(ref: string): ContentRef | null {
  const m = REF.exec(ref);
  return m ? { source: m[1] as 'srd' | 'hb', id: m[2]! } : null;
}

export const formatContentRef = (source: 'srd' | 'hb', id: string): string => `${source}:${id}`;
export const srdRef = (index: string): string => formatContentRef('srd', index);
export const hbRef = (id: string): string => formatContentRef('hb', id);

export const contentRefSchema = z.string().regex(REF, 'Expected "srd:<index>" or "hb:<id>"');
