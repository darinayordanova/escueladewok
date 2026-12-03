import type { CuisineType } from '@/types';

export const CUISINE_COLOR: Record<CuisineType | string, string> = {
  chinese: '#860A15',
  korean: '#C4622D',
  japanese: '#2C5282',
  thai: '#276749',
  vietnamese: '#744C6E',
  valentines: '#A8324F',
};

export const CUISINE_BG: Record<CuisineType | string, string> = {
  chinese: '#FBF0F0',
  korean: '#FDF4EE',
  japanese: '#EEF2FA',
  thai: '#EEF7F2',
  vietnamese: '#F5EFF5',
  valentines: '#F7DCE0', // $valentine-blush, as on the Valentine's page
};

/**
 * Cuisines whose label pill is light: the pale CUISINE_BG with CUISINE_COLOR text,
 * instead of white text on CUISINE_COLOR. Valentine's is blush pink, like its page.
 */
export const LIGHT_PILL_CUISINES: ReadonlySet<string> = new Set(['valentines']);

/** Seasonal cuisines: listed in the calendar legend only while some class uses them. */
export const SEASONAL_CUISINES: ReadonlySet<string> = new Set(['valentines']);

export const CUISINE_FALLBACK_COLOR = '#7A5C5C';
export const CUISINE_FALLBACK_BG = '#F5F0F0';
