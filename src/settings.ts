import type { Hex } from './color';
import type { SceneId, Theme } from './themes/types';

export interface Look {
  theme: Theme;
  scene: SceneId;
  accent: Hex;
  font: 'theme' | 'system' | 'figtree' | 'literata' | 'mono';
  width: number;
  dim: number;
  motion: number;
}
