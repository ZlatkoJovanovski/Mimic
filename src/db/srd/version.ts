/** Pure decision logic for (re)importing the bundled SRD database. */

export interface SrdMeta {
  /** `srd_version` stored in the on-device database, or null if missing/unreadable. */
  version: number | null;
}

/**
 * The bundled asset is imported when the device has no usable SRD database or it is older than
 * the version bundled with this app build.
 */
export function needsSrdImport(meta: SrdMeta | null, bundledVersion: number): boolean {
  if (meta === null || meta.version === null || Number.isNaN(meta.version)) return true;
  return meta.version < bundledVersion;
}
