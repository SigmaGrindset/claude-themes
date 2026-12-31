import type { Hex } from '../color';

export const THEME_IDS = ['minimal', 'aurora', 'paper', 'dunes', 'clouds', 'peaks', 'ink'] as const;
export type ThemeId = (typeof THEME_IDS)[number];
export const SCENE_IDS = ['contour', 'aurora', 'paper', 'dunes', 'clouds', 'peaks', 'ink', 'none'] as const;
export type SceneId = (typeof SCENE_IDS)[number];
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
  defaults: { scene: SceneId; accents: [Hex, Hex, Hex, Hex]; width: number; dim: number; through: number; motion: number };
}
