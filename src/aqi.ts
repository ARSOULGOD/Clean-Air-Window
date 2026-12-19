import type { Category } from '../amplify/shared/air';

// Commonly used CPCB colours; fg chosen for contrast on each background.
export const CATEGORY_COLOURS: Record<Category, { bg: string; fg: string }> = {
  Good: { bg: '#00B050', fg: '#111111' },
  Satisfactory: { bg: '#92D050', fg: '#111111' },
  Moderate: { bg: '#FFFF00', fg: '#111111' },
  Poor: { bg: '#FF9900', fg: '#111111' },
  'Very Poor': { bg: '#FF0000', fg: '#FFFFFF' },
  Severe: { bg: '#C00000', fg: '#FFFFFF' },
};
