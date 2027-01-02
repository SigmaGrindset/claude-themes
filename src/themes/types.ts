import type { Hex } from '../color';
import { pictures, type PictureId } from '../pictures';

const THEMES = ['minimal', 'aurora', 'paper', 'dunes', 'clouds', 'peaks', 'ink'] as const;
export type ThemeId = (typeof THEMES)[number] | PictureId;
const SCENES = ['contour', 'aurora', 'paper', 'dunes', 'clouds', 'peaks', 'ink'] as const;
export type SceneId = (typeof SCENES)[number] | PictureId | 'none';

/** What there is to choose from, in this order. */
export const THEME_IDS: readonly ThemeId[] = [...THEMES, ...pictures];
export const SCENE_IDS: readonly SceneId[] = [...SCENES, ...pictures, 'none'];
export type Family = 'figtree' | 'hanken' | 'instrument' | 'literata' | 'newsreader' | 'plexSans' | 'plexMono';

export interface Theme {
  id: ThemeId;
  name: string;
  mode: 'dark' | 'light';
  layout: 'log' | 'bubbles' | 'cards' | 'headings';
  colors: {
    bg: Hex; text: Hex; muted: Hex; side: Hex; field: Hex; code: Hex; menu: Hex;
    sheet: Hex | null; user: Hex | null; onAccent: Hex;
    keyword: Hex; string: Hex; number: Hex; comment: Hex; line: string; hover: string;
  };
  body: Family;
  display: Family;
  radius: number;
  radiusSmall: number;
  textSize: number;
  lineHeight: number;
  headingWeight: 500 | 600;
  /** `calm` is how much calmer the scene gets in Bare, as little as the sidebar and the title need, by measuring them. */
  defaults: { scene: SceneId; accents: [Hex, Hex, Hex, Hex]; width: number; dim: number; through: number; calm: number; motion: number };
  /** On a new chat the message box lies right on the brightest part of this theme's picture, so this much less of it shows through there. */
  lessOnNewChat?: number;
  /** The brightest color of this theme's picture, where that is far from white. */
  brightest?: Hex;
}
