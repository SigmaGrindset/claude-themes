import type { Rgb } from '../color';
import type { SceneId } from '../themes/types';

export interface SceneColors { bg: Rgb; text: Rgb; accent: Rgb; light: boolean }

export interface Scene {
  id: Exclude<SceneId, 'none'>;
  fragment: string;
  /** Colors whose luminance brackets everything the shader draws at dim 0. */
  bounds(colors: SceneColors): Rgb[];
}

export interface SceneView { scene: SceneId; colors: SceneColors; dim: number; motion: number }
