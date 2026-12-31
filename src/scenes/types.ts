import type { PublicPath } from 'wxt/browser';
import type { Rgb } from '../color';
import type { SceneId } from '../themes/types';

export interface SceneColors { bg: Rgb; text: Rgb; accent: Rgb; light: boolean }

/** An image file of the extension. A shader that reads past its edges gets it `mirrored` or `repeated`. */
export interface Picture { path: PublicPath | `/pictures/${string}`; edges: 'mirrored' | 'repeated' }

export interface Scene {
  id: Exclude<SceneId, 'none'>;
  fragment: string;
  /** What the shader reads as PIC. */
  picture?: Picture;
  /** The scene is that picture, and only moves it. */
  still?: true;
  /** For pixel art: how large each of its pixels is, in CSS pixels. */
  cell?: number;
  /** Colors whose luminance brackets everything the shader draws at dim 0. */
  bounds(colors: SceneColors): Rgb[];
}

export interface SceneView { scene: SceneId; colors: SceneColors; dim: number; motion: number }
