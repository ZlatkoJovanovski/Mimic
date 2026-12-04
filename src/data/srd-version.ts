/**
 * Bump SRD_DB_VERSION whenever the content or schema of assets/db/srd.db changes.
 * On device, the app re-imports the bundled database when its stored version is lower.
 */
export const SRD_DB_VERSION = 4;

/** Provenance of the vendored sources (also in each SOURCE.md under data). Fixed so builds are reproducible. */
export const SRD_SOURCES = {
  srd: {
    project: '5e-bits/5e-database',
    commit: 'a6212beb4b278917c2cff41c2b04c4ef4f3e0d6f',
    date: '2026-10-02',
  },
  open5e: {
    project: 'open5e/open5e-api',
    commit: 'bdcddf2b5f7995c42ac89722d8da563346b6744a',
    date: '2026-11-02',
  },
} as const;
