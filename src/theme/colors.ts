export type AppearanceMode = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export const DEFAULT_APPEARANCE_MODE: AppearanceMode = 'system';

export function isAppearanceMode(value: unknown): value is AppearanceMode {
  return value === 'system' || value === 'light' || value === 'dark';
}

export const ACCENT_COLORS = {
  pink: '#FF5277',
  green: '#78E06F',
  blue: '#62C9E8',
  yellow: '#F7CB56',
  purple: '#B28AFF',
} as const;

export const colors = {
  bg: '#000000',
  card: '#141414',
  card2: '#1C1C1C',
  border: '#222222',
  text: '#F7F7F7',
  muted: '#929292',
  ...ACCENT_COLORS,
};

export type AppThemePalette = {
  scheme: ResolvedTheme;
  // Canvases & surfaces
  bg: string;
  card: string;
  cardElevated: string;
  cardSubtle: string;
  cardNested: string;
  cardSelected: string;
  cardEmpty: string;
  surfacePressed: string;
  surfaceHover: string;
  sheetBg: string;
  sheetBackdrop: string;
  sheetBackdropSoft: string;
  menuBackdrop: string;
  sheetShadow: string;
  menuShadow: string;
  sheetHandle: string;
  iconButtonBg: string;
  headerButtonBg: string;
  controlBg: string;
  pillBg: string;
  pillSoftBg: string;
  pillActiveBg: string;
  pillActiveBorder: string;
  pillActiveText: string;
  pillInactiveText: string;
  menuBg: string;
  menuBorder: string;
  widgetStageBg: string;
  mascotPillBg: string;
  emptyIconBg: string;
  retryBg: string;
  retryText: string;
  neutralSwatchBg: string;

  // Borders & dividers
  border: string;
  borderSubtle: string;
  borderCard: string;
  borderStrong: string;
  divider: string;
  recordDivider: string;
  selectionBorder: string;
  swatchBorder: string;

  // Typography & icons
  text: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textSubtle: string;
  placeholder: string;
  chevron: string;
  icon: string;
  iconMuted: string;
  noteDotNeutral: string;

  // Primary inverted buttons & FAB
  primaryButtonBg: string;
  primaryButtonText: string;
  fabBg: string;
  fabIcon: string;
  fabShadow: string;

  // Floating tab bar
  tabBarBg: string;
  tabBarBorder: string;
  tabBarShadow: string;
  tabBarActiveBg: string;
  tabBarActiveTint: string;
  tabBarInactiveTint: string;

  // Controls, switches & indicators
  switchTrackOff: string;
  switchTrackOn: string;
  switchThumb: string;
  dotInactive: string;
  dotPassed: string;
  dotActive: string;
  selectedDotBg: string;
  selectedDotBorder: string;
  progressTrack: string;
  progressTrackSolid: string;
  overlayButtonBg: string;

  // Charts, heatmaps & stat cards
  heatmapFuture: string;
  heatmapEmpty: string;
  chartGrid: string;
  chartGridBase: string;
  chartPointBg: string;
  chartPointInner: string;
  tooltipBg: string;
  statCardBg: string;
  statCardGradient: string;
  statCardBorder: string;
  habitTileBg: string;
  habitTileBorder: string;
  rangeButtonBg: string;
  monthCountBg: string;
  monthCountText: string;

  // Semantic accents
  destructive: string;
  pink: string;
  green: string;
  blue: string;
  yellow: string;
  purple: string;
  chartGreen: string;
  chartCyan: string;
  chartAmber: string;
  chartOrange: string;
};

export const darkPalette: AppThemePalette = {
  scheme: 'dark',
  bg: '#000000',
  card: '#141416',
  cardElevated: '#1C1C1F',
  cardSubtle: '#0B0B0D',
  cardNested: '#1D1D20',
  cardSelected: '#252529',
  cardEmpty: '#111111',
  surfacePressed: 'rgba(255, 255, 255, 0.05)',
  surfaceHover: '#262629',
  sheetBg: '#141416',
  sheetBackdrop: 'rgba(0, 0, 0, 0.68)',
  sheetBackdropSoft: 'rgba(0, 0, 0, 0.62)',
  menuBackdrop: 'rgba(0, 0, 0, 0.32)',
  sheetShadow: '0 -12px 40px rgba(0, 0, 0, 0.65)',
  menuShadow: '0 12px 32px rgba(0, 0, 0, 0.65)',
  sheetHandle: 'rgba(255, 255, 255, 0.2)',
  iconButtonBg: '#232326',
  headerButtonBg: '#202022',
  controlBg: '#28282C',
  pillBg: '#1C1C1E',
  pillSoftBg: '#121212',
  pillActiveBg: '#262626',
  pillActiveBorder: '#444444',
  pillActiveText: '#FFFFFF',
  pillInactiveText: '#666666',
  menuBg: '#18181A',
  menuBorder: '#2D2D30',
  widgetStageBg: '#070709',
  mascotPillBg: '#222226',
  emptyIconBg: '#17231B',
  retryBg: '#242424',
  retryText: '#FFFFFF',
  neutralSwatchBg: '#2C2C30',

  border: '#222222',
  borderSubtle: 'rgba(255, 255, 255, 0.08)',
  borderCard: 'rgba(255, 255, 255, 0.1)',
  borderStrong: 'rgba(255, 255, 255, 0.24)',
  divider: 'rgba(255, 255, 255, 0.08)',
  recordDivider: '#292929',
  selectionBorder: '#FFFFFF',
  swatchBorder: 'rgba(255, 255, 255, 0.14)',

  text: '#FFFFFF',
  textPrimary: '#F5F5F7',
  textSecondary: '#D4D4D8',
  textMuted: '#8E8E93',
  textSubtle: '#737378',
  placeholder: '#737378',
  chevron: '#636366',
  icon: '#F5F5F7',
  iconMuted: '#DDDDDD',
  noteDotNeutral: 'rgba(255, 255, 255, 0.55)',

  primaryButtonBg: '#FFFFFF',
  primaryButtonText: '#111111',
  fabBg: '#F5F5F5',
  fabIcon: '#111111',
  fabShadow: '0 3px 15px rgba(255, 255, 255, 0.17)',

  tabBarBg: 'rgba(28, 28, 28, 0.92)',
  tabBarBorder: 'rgba(255, 255, 255, 0.1)',
  tabBarShadow: '0 3px 16px rgba(0, 0, 0, 0.48)',
  tabBarActiveBg: '#3A3A3A',
  tabBarActiveTint: '#FFFFFF',
  tabBarInactiveTint: '#929292',

  switchTrackOff: '#39393D',
  switchTrackOn: '#34C759',
  switchThumb: '#FFFFFF',
  dotInactive: 'rgba(255, 255, 255, 0.18)',
  dotPassed: 'rgba(255, 255, 255, 0.45)',
  dotActive: '#FFFFFF',
  selectedDotBg: '#FFFFFF',
  selectedDotBorder: 'rgba(0, 0, 0, 0.28)',
  progressTrack: 'rgba(255, 255, 255, 0.12)',
  progressTrackSolid: '#353535',
  overlayButtonBg: 'rgba(255, 255, 255, 0.1)',

  heatmapFuture: 'rgba(255, 255, 255, 0.05)',
  heatmapEmpty: 'rgba(255, 255, 255, 0.1)',
  chartGrid: '#262626',
  chartGridBase: '#363636',
  chartPointBg: '#101010',
  chartPointInner: '#F6F6F6',
  tooltipBg: '#1D1D1D',
  statCardBg: 'transparent',
  statCardGradient:
    'radial-gradient(circle at center, rgba(255, 255, 255, 0) 25%, rgba(255, 255, 255, 0.05) 62%, rgba(255, 255, 255, 0.14) 100%)',
  statCardBorder: 'rgba(255, 255, 255, 0.12)',
  habitTileBg: '#0B0B0B',
  habitTileBorder: '#1D1D1D',
  rangeButtonBg: 'rgba(255, 255, 255, 0.1)',
  monthCountBg: '#F1F1F1',
  monthCountText: '#111111',

  destructive: '#FF6577',
  ...ACCENT_COLORS,
  chartGreen: '#45DE79',
  chartCyan: '#28C8E5',
  chartAmber: '#F5D84B',
  chartOrange: '#FF8B35',
};

export const lightPalette: AppThemePalette = {
  scheme: 'light',
  bg: '#F5F5F7',
  card: '#FFFFFF',
  cardElevated: '#F2F2F7',
  cardSubtle: '#FFFFFF',
  cardNested: '#F2F2F7',
  cardSelected: '#E9E9EF',
  cardEmpty: '#FFFFFF',
  surfacePressed: 'rgba(0, 0, 0, 0.04)',
  surfaceHover: '#EBEBF0',
  sheetBg: '#FFFFFF',
  sheetBackdrop: 'rgba(0, 0, 0, 0.38)',
  sheetBackdropSoft: 'rgba(0, 0, 0, 0.34)',
  menuBackdrop: 'rgba(0, 0, 0, 0.16)',
  sheetShadow: '0 -8px 30px rgba(0, 0, 0, 0.14)',
  menuShadow: '0 12px 28px rgba(0, 0, 0, 0.14)',
  sheetHandle: 'rgba(0, 0, 0, 0.16)',
  iconButtonBg: '#EFEFF4',
  headerButtonBg: '#FFFFFF',
  controlBg: '#E5E5EA',
  pillBg: '#FFFFFF',
  pillSoftBg: '#EAEAEF',
  pillActiveBg: '#18181B',
  pillActiveBorder: '#18181B',
  pillActiveText: '#FFFFFF',
  pillInactiveText: '#6E6E73',
  menuBg: '#FFFFFF',
  menuBorder: 'rgba(0, 0, 0, 0.1)',
  widgetStageBg: '#ECECF0',
  mascotPillBg: '#F0F0F5',
  emptyIconBg: '#E8F8EB',
  retryBg: '#18181B',
  retryText: '#FFFFFF',
  neutralSwatchBg: '#D1D1D6',

  border: '#E5E5EA',
  borderSubtle: 'rgba(0, 0, 0, 0.08)',
  borderCard: 'rgba(0, 0, 0, 0.08)',
  borderStrong: 'rgba(0, 0, 0, 0.2)',
  divider: 'rgba(0, 0, 0, 0.08)',
  recordDivider: '#ECECF0',
  selectionBorder: '#111113',
  swatchBorder: 'rgba(0, 0, 0, 0.14)',

  text: '#111113',
  textPrimary: '#1C1C1E',
  textSecondary: '#3A3A3C',
  textMuted: '#6E6E73',
  textSubtle: '#8E8E93',
  placeholder: '#9A9AA0',
  chevron: '#AEAEB2',
  icon: '#1C1C1E',
  iconMuted: '#3A3A3C',
  noteDotNeutral: 'rgba(0, 0, 0, 0.35)',

  primaryButtonBg: '#111113',
  primaryButtonText: '#FFFFFF',
  fabBg: '#111113',
  fabIcon: '#FFFFFF',
  fabShadow: '0 6px 18px rgba(0, 0, 0, 0.22)',

  tabBarBg: 'rgba(255, 255, 255, 0.94)',
  tabBarBorder: 'rgba(0, 0, 0, 0.08)',
  tabBarShadow: '0 6px 24px rgba(0, 0, 0, 0.12)',
  tabBarActiveBg: '#18181B',
  tabBarActiveTint: '#FFFFFF',
  tabBarInactiveTint: '#6E6E73',

  switchTrackOff: '#D1D1D6',
  switchTrackOn: '#34C759',
  switchThumb: '#FFFFFF',
  dotInactive: 'rgba(0, 0, 0, 0.15)',
  dotPassed: 'rgba(0, 0, 0, 0.4)',
  dotActive: '#111113',
  selectedDotBg: '#111113',
  selectedDotBorder: 'rgba(255, 255, 255, 0.85)',
  progressTrack: 'rgba(0, 0, 0, 0.08)',
  progressTrackSolid: '#E5E5EA',
  overlayButtonBg: 'rgba(0, 0, 0, 0.06)',

  heatmapFuture: 'rgba(0, 0, 0, 0.04)',
  heatmapEmpty: 'rgba(0, 0, 0, 0.09)',
  chartGrid: '#E2E2E8',
  chartGridBase: '#C8C8D0',
  chartPointBg: '#FFFFFF',
  chartPointInner: '#111113',
  tooltipBg: '#FFFFFF',
  statCardBg: '#FFFFFF',
  statCardGradient:
    'radial-gradient(circle at center, rgba(0, 0, 0, 0) 35%, rgba(0, 0, 0, 0.025) 75%, rgba(0, 0, 0, 0.055) 100%)',
  statCardBorder: 'rgba(0, 0, 0, 0.08)',
  habitTileBg: '#FFFFFF',
  habitTileBorder: '#E5E5EA',
  rangeButtonBg: 'rgba(0, 0, 0, 0.06)',
  monthCountBg: '#18181B',
  monthCountText: '#FFFFFF',

  destructive: '#E02D46',
  ...ACCENT_COLORS,
  chartGreen: '#1B9E4B',
  chartCyan: '#0C89A8',
  chartAmber: '#C28F0E',
  chartOrange: '#D96214',
};

export function getThemePalette(scheme: ResolvedTheme): AppThemePalette {
  return scheme === 'light' ? lightPalette : darkPalette;
}

const LIGHT_READABLE_ACCENT_MAP: Record<string, string> = {
  '#ff5277': '#DF2B56',
  '#78e06f': '#1E9A44',
  '#62c9e8': '#0B83A8',
  '#f7cb56': '#B88308',
  '#b28aff': '#7344D6',
};

/**
 * Returns a contrast-safe accent color for text & large numbers on light surfaces,
 * while leaving dark-mode colors untouched.
 */
export function getReadableAccent(hex: string, scheme: ResolvedTheme): string {
  if (scheme === 'dark') return hex;
  const normalized = hex.trim().toLowerCase();
  return LIGHT_READABLE_ACCENT_MAP[normalized] ?? hex;
}

function rgbaHex(hex: string, alpha: number, fallbackScheme: ResolvedTheme) {
  if (!/^#[\da-f]{6}$/i.test(hex)) {
    return fallbackScheme === 'light'
      ? `rgba(0, 0, 0, ${alpha})`
      : `rgba(255, 255, 255, ${alpha})`;
  }
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getTintedCardStyle(accentHex: string, scheme: ResolvedTheme) {
  if (scheme === 'light') {
    return {
      borderColor: rgbaHex(accentHex, 0.3, 'light'),
      backgroundImage: `linear-gradient(180deg, ${rgbaHex(accentHex, 0.04, 'light')} 0%, ${rgbaHex(accentHex, 0.1, 'light')} 52%, ${rgbaHex(accentHex, 0.18, 'light')} 100%)`,
    };
  }
  return {
    borderColor: rgbaHex(accentHex, 0.22, 'dark'),
    backgroundImage: `linear-gradient(180deg, ${rgbaHex(accentHex, 0.04, 'dark')} 0%, ${rgbaHex(accentHex, 0.12, 'dark')} 50%, ${rgbaHex(accentHex, 0.26, 'dark')} 100%)`,
  };
}

export function getNoteTintedStyle(accentHex: string, scheme: ResolvedTheme) {
  if (scheme === 'light') {
    return {
      borderColor: rgbaHex(accentHex, 0.3, 'light'),
      backgroundImage: `linear-gradient(180deg, ${rgbaHex(accentHex, 0.05, 'light')} 0%, ${rgbaHex(accentHex, 0.14, 'light')} 100%)`,
    };
  }
  return {
    borderColor: rgbaHex(accentHex, 0.24, 'dark'),
    backgroundImage: `linear-gradient(180deg, ${rgbaHex(accentHex, 0.05, 'dark')} 0%, ${rgbaHex(accentHex, 0.14, 'dark')} 100%)`,
  };
}
