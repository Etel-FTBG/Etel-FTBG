// The ETEL colours, light and dark (the approved pictures: docs/phase2-mockups/etelapp). Navy is the base, gold fill is the ONE
// main button on a screen, green means online or done, red means an error or going offline.
export type ThemeMode = 'dark' | 'light';

export interface Palette {
  mode: ThemeMode;
  bg: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  gold: string;        // gold lines and icons
  goldStrong: string;  // gold text
  goldFill: string;    // the main button
  onGold: string;      // text on the main button
  navy: string;
  tint: string;
  ok: string;
  okBg: string;
  border: string;
  borderSoft: string;
  glow: string;
  danger: string;
  // The driver screens: blue = chosen and links, a soft field behind amounts of money, a soft warning.
  blue: string;
  blueText: string;
  blueBg: string;
  moneyBg: string;
  moneyText: string;
  warnBg: string;
  warnText: string;
}

const BRAND = { navy: '#061230', goldFill: '#F6C22B', onGold: '#061230' };

export const DARK: Palette = {
  ...BRAND,
  mode: 'dark',
  bg: '#0D0F14',
  surface: '#161A23',
  surfaceAlt: '#1C212C',
  text: '#EEF1F7',
  textSecondary: '#A9B1C3',
  textMuted: '#8F99AD',
  gold: '#F6C22B',
  goldStrong: '#F6C22B',
  tint: '#2C2715',
  ok: '#4CC796',
  okBg: '#18302A',
  border: '#272D39',
  borderSoft: '#272D39',
  glow: '#2C2715',
  danger: '#E5484D',
  blue: '#4D94FF',
  blueText: '#7DB1FF',
  blueBg: '#172743',
  moneyBg: '#3A3118',
  moneyText: '#FFD35A',
  warnBg: '#312A1C',
  warnText: '#F2B24C',
};

export const LIGHT: Palette = {
  ...BRAND,
  mode: 'light',
  bg: '#F4F6FA',
  surface: '#FFFFFF',
  surfaceAlt: '#F0F3F8',
  text: '#061230',
  textSecondary: '#4A5573',
  textMuted: '#6B7591',
  gold: '#B8860B',
  goldStrong: '#8A6100',
  tint: '#FDF3D3',
  ok: '#0F7552',
  okBg: '#E5F5EE',
  border: '#E3E7EF',
  borderSoft: '#E3E7EF',
  glow: '#FDF3D3',
  danger: '#C0362C',
  blue: '#1F7BFF',
  blueText: '#1368E8',
  blueBg: '#E3EEFF',
  moneyBg: '#FFF1C7',
  moneyText: '#4A3300',
  warnBg: '#FFF4DB',
  warnText: '#8A5A00',
};

// A phone with no saved choice starts light; a saved choice is kept.
export function startMode(saved: string | null): ThemeMode {
  return saved === 'dark' ? 'dark' : 'light';
}
