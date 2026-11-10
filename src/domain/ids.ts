/**
 * Id generation. Pure and injectable: the app installs a secure generator at startup
 * (src/lib/install-id-generator.ts) and tests can install a deterministic one.
 */
export type IdGenerator = () => string;

/** RFC 4122 v4-shaped fallback, used only when no secure source is available. */
function fallbackUuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

const defaultGenerator: IdGenerator = () => {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  return typeof c?.randomUUID === 'function' ? c.randomUUID() : fallbackUuid();
};

let generator: IdGenerator = defaultGenerator;

export const newId = (): string => generator();

/** Replace the generator; call with no argument to restore the default. */
export function setIdGenerator(next?: IdGenerator): void {
  generator = next ?? defaultGenerator;
}
