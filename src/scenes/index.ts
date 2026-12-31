import { mix, parseHex, type Rgb } from '../color';
import type { Look } from '../settings';
import { aurora } from './aurora';
import { clouds } from './clouds';
import { contour } from './contour';
import { dunes } from './dunes';
import { ink } from './ink';
import { paper } from './paper';
import { peaks } from './peaks';
import { photos } from './photos';
import { BRIGHTEST, hasStars, starsOpacity } from './stars';
import type { Scene, SceneColors } from './types';

export const scenes: Record<Scene['id'], Scene> = { contour, aurora, paper, dunes, clouds, peaks, ink, ...photos };

export const sceneColors = ({ theme, accent }: Look): SceneColors => ({
  bg: parseHex(theme.colors.bg),
  text: parseHex(theme.colors.text),
  accent: parseHex(accent),
  light: theme.mode === 'light',
});

/** Colors whose luminance brackets everything that shows behind the page. */
export function behind(look: Look): Rgb[] {
  const { scene, dim } = look;
  const colors = sceneColors(look);
  if (scene === 'none') return [colors.bg];
  const sky = scenes[scene].bounds(colors).map((color) => mix(color, colors.bg, dim));
  if (!hasStars(scene, colors.light)) return sky;
  return [...sky, ...sky.map((color) => mix(color, BRIGHTEST.color, BRIGHTEST.alpha * starsOpacity(dim)))];
}
