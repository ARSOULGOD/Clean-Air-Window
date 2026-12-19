import type { Category } from '../amplify/shared/air';

// Commonly used CPCB colours; the category name is always printed next to them.
export const CATEGORY_COLOURS: Record<Category, string> = {
  Good: '#00B050',
  Satisfactory: '#92D050',
  Moderate: '#FFFF00',
  Poor: '#FF9900',
  'Very Poor': '#FF0000',
  Severe: '#C00000',
};
