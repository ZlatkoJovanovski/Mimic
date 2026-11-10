import { contentRefSchema, formatContentRef, hbRef, parseContentRef, srdRef } from './content-ref';
import { newId, setIdGenerator } from './ids';

describe('content refs', () => {
  it('formats and parses', () => {
    expect(srdRef('fireball')).toBe('srd:fireball');
    expect(hbRef('abc')).toBe('hb:abc');
    expect(formatContentRef('srd', 'tob-2023:aboleth')).toBe('srd:tob-2023:aboleth');
    expect(parseContentRef('srd:tob-2023:aboleth')).toEqual({
      source: 'srd',
      id: 'tob-2023:aboleth',
    });
    expect(parseContentRef('hb:1234')).toEqual({ source: 'hb', id: '1234' });
  });

  it('rejects malformed refs', () => {
    expect(parseContentRef('fireball')).toBeNull();
    expect(parseContentRef('x:fireball')).toBeNull();
    expect(parseContentRef('srd:')).toBeNull();
    expect(contentRefSchema.safeParse('srd:fireball').success).toBe(true);
    expect(contentRefSchema.safeParse('fireball').success).toBe(false);
  });
});

describe('ids', () => {
  afterEach(() => setIdGenerator());

  it('generates uuid-shaped, unique ids by default', () => {
    const a = newId();
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(newId()).not.toBe(a);
  });

  it('can be replaced for deterministic tests', () => {
    let n = 0;
    setIdGenerator(() => `id-${++n}`);
    expect([newId(), newId()]).toEqual(['id-1', 'id-2']);
  });
});
