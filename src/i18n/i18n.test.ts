import { applyLanguage, i18n, resolveLanguage, SUPPORTED_LANGUAGES } from './index';

afterEach(async () => {
  await i18n.changeLanguage('en');
});

describe('i18n', () => {
  it('returns English strings', () => {
    expect(i18n.t('tabs.characters', { lng: 'en' })).toBe('Characters');
  });

  it('returns Macedonian strings', () => {
    expect(i18n.t('tabs.characters', { lng: 'mk' })).toBe('Ликови');
    expect(i18n.t('abilities.str', { lng: 'mk' })).toBe('Сила');
  });

  it('falls back to English for a language we do not have', () => {
    expect(i18n.t('tabs.characters', { lng: 'de' })).toBe('Characters');
  });

  it('returns the key for unknown keys', () => {
    expect(i18n.t('does.not.exist')).toBe('does.not.exist');
  });

  it('fills in placeholders in both languages', () => {
    expect(i18n.t('about.version', { lng: 'en', version: '1.2' })).toBe('Version 1.2');
    expect(i18n.t('about.version', { lng: 'mk', version: '1.2' })).toBe('Верзија 1.2');
  });

  it('knows the supported languages', () => {
    expect(SUPPORTED_LANGUAGES).toEqual(['en', 'mk']);
  });
});

describe('plurals', () => {
  it('English: one and other', () => {
    expect(i18n.t('rest.change.hitDice', { lng: 'en', count: 1 })).toBe('Spend 1 hit die');
    expect(i18n.t('rest.change.hitDice', { lng: 'en', count: 3 })).toBe('Spend 3 hit dice');
    expect(i18n.t('rest.change.hitDice', { lng: 'en', count: 0 })).toBe('Spend 0 hit dice');
    expect(i18n.t('encounter.ended', { lng: 'en', count: 1 })).toBe('Ended after 1 round');
    expect(i18n.t('levelUp.hpGain', { lng: 'en', count: 1, con: 0 })).toBe(
      'You gain 1 hit point (Constitution 0).',
    );
  });

  it('Macedonian: one and other', () => {
    expect(i18n.t('rest.change.hitDice', { lng: 'mk', count: 1 })).toBe('Потроши 1 коцка на живот');
    expect(i18n.t('rest.change.hitDice', { lng: 'mk', count: 5 })).toBe('Потроши 5 коцки на живот');
    expect(i18n.t('encounter.ended', { lng: 'mk', count: 1 })).toBe('Завршена по 1 рунда');
    expect(i18n.t('encounter.ended', { lng: 'mk', count: 4 })).toBe('Завршена по 4 рунди');
  });
});

describe('language choice', () => {
  it('follows the phone when it is a language we have, else English', () => {
    expect(resolveLanguage('system', 'mk')).toBe('mk');
    expect(resolveLanguage('system', 'en')).toBe('en');
    expect(resolveLanguage('system', 'de')).toBe('en');
    expect(resolveLanguage('system', undefined)).toBe('en');
  });

  it('a fixed choice wins over the phone', () => {
    expect(resolveLanguage('en', 'mk')).toBe('en');
    expect(resolveLanguage('mk', 'de')).toBe('mk');
  });

  it('switches the interface language', async () => {
    await applyLanguage('mk');
    expect(i18n.language).toBe('mk');
    expect(i18n.t('tabs.dice')).toBe('Коцки');
    await applyLanguage('en');
    expect(i18n.t('tabs.dice')).toBe('Dice');
  });
});
