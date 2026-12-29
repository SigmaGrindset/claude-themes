import type { Look } from '../settings';
import { paper } from './paper';
import type { Theme, ThemeId } from './types';

export const themes: Partial<Record<ThemeId, Theme>> = { paper };

export function defaultLook(id: ThemeId): Look {
  const theme = themes[id];
  if (!theme) throw new Error(`Theme ${id} is not available yet`);
  const { scene, accents, width, dim, motion } = theme.defaults;
  return { theme, scene, accent: accents[0], font: 'theme', width, dim, motion };
}
