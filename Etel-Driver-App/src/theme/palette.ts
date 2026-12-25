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
};

// A phone with no saved choice starts light; a saved choice is kept.
export function startMode(saved: string | null): ThemeMode {
  return saved === 'dark' ? 'dark' : 'light';
}
