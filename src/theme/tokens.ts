export type ColorScheme = 'light' | 'dark';

const light = {
  surface: '#FBF7F2',
  surfaceAlt: '#F1EAE0',
  text: '#1F1A17',
  textMuted: '#6B5F57',
  primary: '#8E1B2F', // deep crimson
  onPrimary: '#FFFFFF',
  accent: '#B8892B', // gold
  success: '#2E7D4F',
  danger: '#B3261E',
  warning: '#B26A00',
  border: '#D9CEC1',
  hp: '#C62F3F',
  slot: '#3B5BA9',
  concentration: '#7A3FA0',
  /** Action text on the inverse bar (snackbar): the bar uses `text` as its background. */
  inverseAction: '#FFD38A',
} as const;

const dark: Record<keyof typeof light, string> = {
  surface: '#161211',
  surfaceAlt: '#221C1A',
  text: '#F3EBE4',
  textMuted: '#B4A79D',
  primary: '#E0566B',
  onPrimary: '#1A0A0D',
  accent: '#E0B34F',
  success: '#6FCF97',
  danger: '#F2766D',
  warning: '#F0A93B',
  border: '#3A3130',
  hp: '#F0707F',
  slot: '#8FA9F0',
  concentration: '#C79BE6',
  inverseAction: '#8E1B2F',
};

export type Colors = Record<keyof typeof light, string>;

/** Colour schemes the user can pick in Settings. Each has a light and a dark variant. */
export const PALETTE_IDS = ['crimson', 'arcane', 'forest', 'ocean'] as const;
export type PaletteId = (typeof PALETTE_IDS)[number];

const arcaneLight: Colors = {
  ...light,
  surface: '#F8F7FC',
  surfaceAlt: '#ECEAF5',
  text: '#1A1823',
  textMuted: '#5A5670',
  primary: '#5B3FA8',
  border: '#D3CFE3',
};
const arcaneDark: Colors = {
  ...dark,
  surface: '#121019',
  surfaceAlt: '#1D1A29',
  text: '#EFEBFA',
  textMuted: '#B0A9C6',
  primary: '#A68BF0',
  onPrimary: '#140C2A',
  border: '#342F48',
  inverseAction: '#5B3FA8',
};
const forestLight: Colors = {
  ...light,
  surface: '#F6F8F3',
  surfaceAlt: '#E8EEE2',
  text: '#1A1F18',
  textMuted: '#4F594A',
  primary: '#2F6B3C',
  success: '#2E7D4F',
  border: '#CBD6C2',
};
const forestDark: Colors = {
  ...dark,
  surface: '#111612',
  surfaceAlt: '#1B231C',
  text: '#E9F0E6',
  textMuted: '#A9B8A4',
  primary: '#7CCB8B',
  onPrimary: '#0B1D10',
  border: '#2E3C30',
  inverseAction: '#2F6B3C',
};
const oceanLight: Colors = {
  ...light,
  surface: '#F4F8FA',
  surfaceAlt: '#E3EDF2',
  text: '#131D22',
  textMuted: '#495B65',
  primary: '#14607F',
  border: '#C5D6DE',
};
const oceanDark: Colors = {
  ...dark,
  surface: '#0F1417',
  surfaceAlt: '#182126',
  text: '#E6F0F5',
  textMuted: '#A3B6C0',
  primary: '#6CC0E3',
  onPrimary: '#08202B',
  border: '#2B3A42',
  inverseAction: '#14607F',
};

export const palettes: Record<PaletteId, Record<ColorScheme, Colors>> = {
  crimson: { light, dark },
  arcane: { light: arcaneLight, dark: arcaneDark },
  forest: { light: forestLight, dark: forestDark },
  ocean: { light: oceanLight, dark: oceanDark },
};

/** The default (crimson) colours. */
export const colors: Record<ColorScheme, Colors> = palettes.crimson;

/** 4-pt spacing scale. */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 8, md: 14, lg: 22, pill: 999 } as const;

/** Soft elevation for cards and floating bars (Android uses `elevation`). */
export const elevation = {
  card: {
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
} as const;

export const type = {
  display: { fontSize: 34, lineHeight: 42, fontWeight: '800', letterSpacing: -0.5 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: -0.2 },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  mono: { fontSize: 15, lineHeight: 20, fontWeight: '400', fontFamily: 'monospace' },
} as const;

/** Minimum touch target in dp (accessibility). */
export const minTouch = 48;

export const hitSlop = { top: 8, bottom: 8, left: 8, right: 8 } as const;

export interface Theme {
  scheme: ColorScheme;
  palette: PaletteId;
  colors: Colors;
  space: typeof space;
  radius: typeof radius;
  elevation: typeof elevation;
  type: typeof type;
  minTouch: number;
  hitSlop: typeof hitSlop;
}

export function createTheme(scheme: ColorScheme, palette: PaletteId = 'crimson'): Theme {
  return {
    scheme,
    palette,
    colors: palettes[palette][scheme],
    space,
    radius,
    elevation,
    type,
    minTouch,
    hitSlop,
  };
}
