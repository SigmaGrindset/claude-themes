import type { Look } from '../settings';
import { aurora } from './aurora';
import { dunes } from './dunes';
import { minimal } from './minimal';
import { paper } from './paper';
import type { Theme, ThemeId } from './types';

export const themes: Record<ThemeId, Theme> = { minimal, aurora, paper, dunes };

export function defaultLook(id: ThemeId): Look {
  const theme = themes[id];
  const { scene, accents, width, dim, through, motion } = theme.defaults;
  return { theme, scene, accent: accents[0], font: 'theme', width, dim, through, motion };
}
