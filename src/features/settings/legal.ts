/** Legal and attribution text shown in the app. Keep in sync with the SOURCE.md files under data. */
import documents from './open5e-documents.json';

export const SRD_SOURCE_KEY = 'srd-5.1';

/** Required attribution for the SRD 5.1 (CC BY 4.0). */
export const SRD_ATTRIBUTION =
  'This work includes material taken from the System Reference Document 5.1 ("SRD 5.1") by ' +
  'Wizards of the Coast LLC and available at https://dnd.wizards.com/resources/systems-reference-document. ' +
  'The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at ' +
  'https://creativecommons.org/licenses/by/4.0/legalcode.';

export const DISCLAIMER =
  'Mimic is an unofficial, fan-made companion app. It is not affiliated with, endorsed, sponsored or ' +
  'specifically approved by Wizards of the Coast LLC.';

export const DATA_CREDITS = [
  {
    name: '5e-database',
    text: 'SRD data is taken from the 5e-database project (MIT licence), https://github.com/5e-bits/5e-database.',
  },
  {
    name: 'Open5e',
    text: 'Additional open-licensed content is taken from the Open5e project, https://github.com/open5e/open5e-api. Each document keeps its own licence, listed below.',
  },
  {
    name: 'three.js',
    text: 'The 3D dice are drawn with three.js (MIT licence), https://threejs.org. The numbers on the dice use the Droid Sans Bold typeface data shipped with its examples (Apache License 2.0, Copyright The Android Open Source Project).',
  },
] as const;

export const OGL_NOTICE =
  'Open Game License v 1.0a Copyright 2000, Wizards of the Coast, Inc. ' +
  'Portions of this app are Open Game Content distributed under the Open Game License 1.0a. ' +
  'Product Identity of the publishers is not used.';

export const LICENCE_LABELS: Record<string, string> = {
  'cc-by-40': 'CC BY 4.0',
  'ogl-10a': 'OGL 1.0a',
  cc0: 'CC0',
};

export interface Open5eDocument {
  key: string;
  name: string;
  publisher: string;
  author: string;
  licences: string[];
  url: string;
  year: string;
}

export const OPEN5E_DOCUMENTS: Open5eDocument[] = documents;

/** Readable name of a content source key ("srd-5.1" or an Open5e document key). */
export function sourceLabel(source: string): string {
  if (source === SRD_SOURCE_KEY) return 'SRD 5.1';
  return OPEN5E_DOCUMENTS.find((d) => d.key === source)?.name ?? source;
}

export const licenceLabel = (id: string): string => LICENCE_LABELS[id] ?? id;
