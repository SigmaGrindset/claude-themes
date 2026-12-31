import { browser, type PublicPath } from 'wxt/browser';
import type { Picture } from './types';

/** How many pairs of random numbers the noise table has on each side. A power of two. */
export const NOISE_SIZE = 256;

const fract = (value: number) => value - Math.floor(value);

/**
 * Random pairs, always the same ones. The formula is hash22 from "Hash without Sine", copyright (c) 2014 David Hoskins, MIT License.
 * The scenes were made with its numbers from -128 to 127, so the second half of the table has the negative ones.
 */
export function noiseTable(): Uint8Array {
  const table = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 2);
  const signed = (i: number) => (i < NOISE_SIZE / 2 ? i : i - NOISE_SIZE);
  for (let i = 0; i < NOISE_SIZE * NOISE_SIZE; i++) {
    const [x, y] = [signed(i % NOISE_SIZE), signed(Math.floor(i / NOISE_SIZE))];
    let [a, b, c] = [fract(x * 0.1031), fract(y * 0.103), fract(x * 0.0973)];
    const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
    [a, b, c] = [a + d, b + d, c + d];
    table.set([Math.round(fract((a + b) * c) * 255), Math.round(fract((a + c) * b) * 255)], i * 2);
  }
  return table;
}

/** Reads an image file of the extension. claude.ai's rules for images don't apply, because the page never gets it as one. */
export async function loadPicture(path: Picture['path'], options: ImageBitmapOptions): Promise<ImageBitmap> {
  // Its types only know the files in the folder `public`.
  const response = await fetch(browser.runtime.getURL(path as PublicPath));
  return createImageBitmap(await response.blob(), options);
}
