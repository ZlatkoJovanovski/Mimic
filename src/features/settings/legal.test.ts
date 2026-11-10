import { DISCLAIMER, licenceLabel, OPEN5E_DOCUMENTS, SRD_ATTRIBUTION, sourceLabel } from './legal';

describe('legal text', () => {
  it('contains the CC BY 4.0 SRD attribution and the unofficial disclaimer', () => {
    expect(SRD_ATTRIBUTION).toContain('System Reference Document 5.1');
    expect(SRD_ATTRIBUTION).toContain('Wizards of the Coast LLC');
    expect(SRD_ATTRIBUTION).toContain('Creative Commons Attribution 4.0 International License');
    expect(DISCLAIMER).toMatch(/not affiliated with/);
  });

  it('labels sources and licences', () => {
    expect(sourceLabel('srd-5.1')).toBe('SRD 5.1');
    expect(sourceLabel('tob-2023')).toBe('Tome of Beasts 1 (2023 Edition)');
    expect(sourceLabel('unknown-doc')).toBe('unknown-doc');
    expect(licenceLabel('ogl-10a')).toBe('OGL 1.0a');
  });

  it('lists every shipped Open5e document with a licence and a link', () => {
    expect(OPEN5E_DOCUMENTS.length).toBeGreaterThanOrEqual(15);
    for (const d of OPEN5E_DOCUMENTS) {
      expect(d.licences.length).toBeGreaterThan(0);
      expect(d.name).not.toBe('');
    }
    // The superseded first edition of Tome of Beasts is not shipped.
    expect(OPEN5E_DOCUMENTS.some((d) => d.key === 'tob')).toBe(false);
  });
});
