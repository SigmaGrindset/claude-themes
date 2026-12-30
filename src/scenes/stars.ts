import type { Rgb } from '../color';
import type { SceneId } from '../themes/types';

interface Star { x: number; y: number; radius: number; color: Rgb; alpha: number }

const PINK: Rgb = [255, 226, 244];
const BLUE: Rgb = [220, 228, 255];
/** One star for this many square pixels. */
const ROOM = 5200;

/** Where the stars end, so none shows in front of the mountains. */
export const STARS_CLIP = 'inset(0 0 26% 0)';
/** No star is brighter than this. */
export const BRIGHTEST: Pick<Star, 'color' | 'alpha'> = { color: PINK, alpha: 0.92 };

export const hasStars = (scene: SceneId, light: boolean) => scene === 'aurora' && !light;

/** Stars fade less than the sky. */
export const starsOpacity = (dim: number) => 1 - dim * 0.7;

/** The stars for a window of this size. The numbers only look random, so the same size always gets the same stars. */
export function starField(width: number, height: number): Star[] {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: Math.ceil((width * height) / ROOM) }, () => {
    const size = random() ** 5;
    // The order of the calls decides what each star gets.
    const color = random() < 0.3 ? PINK : BLUE;
    return { color, alpha: 0.22 + size * 0.7, x: random() * width, y: random() * height, radius: 0.45 + size * 0.9 };
  });
}

/** Fills the canvas, making it `width` by `height` pixels large. `ratio` is how many of them a CSS pixel has on each side. */
export function drawStars(canvas: HTMLCanvasElement, width: number, height: number, ratio: number) {
  Object.assign(canvas, { width, height }); // Clears it too.
  const context = canvas.getContext('2d')!;
  context.scale(ratio, ratio);
  for (const { x, y, radius, color, alpha } of starField(width / ratio, height / ratio)) {
    context.fillStyle = `rgb(${color.join(' ')} / ${alpha})`;
    context.beginPath();
    context.arc(x, y, radius, 0, 2 * Math.PI);
    context.fill();
  }
}
