import type { Look } from '../settings';
import { aurora } from './aurora';
import { clouds } from './clouds';
import { dunes } from './dunes';
import { ink } from './ink';
import { minimal } from './minimal';
import { paper } from './paper';
import { peaks } from './peaks';
import { photos } from './photos';
import type { Theme, ThemeId } from './types';

export const themes: Record<ThemeId, Theme> = { minimal, aurora, paper, dunes, clouds, peaks, ink, ...photos };

export function defaultLook(id: ThemeId): Look {
  const theme = themes[id];
  const { scene, accents, width, dim, through, motion } = theme.defaults;
  return { theme, material: 'tint', floating: false, scene, accent: accents[0], font: 'theme', width, dim, through, behind: 0, motion };
}
