import { expect, test } from '@playwright/test';
import { luminance, parseHex, type Rgb } from '../../src/color';
import { readFile } from 'node:fs/promises';
import { sceneColors, scenes } from '../../src/scenes';
import { HEAD } from '../../src/scenes/shared';
import { NOISE_SIZE, noiseTable } from '../../src/scenes/textures';
import { defaultLook, themes } from '../../src/themes';
import { THEME_IDS } from '../../src/themes/types';
import { LAYOUT_THEMES } from './claude';

const SIZE = { width: 640, height: 360 };
const TIMES = [20, 140, 900];
const HARD_ACCENTS = ['#000000', '#ffffff', '#ff0000'] as const;
const TOLERANCE = 0.005;

/** In the page: draws the shader at each time and returns the darkest and the brightest pixel of all. */
async function draw({ fragment, colors, size, times, noise, picture }: {
  fragment: string; colors: Record<'BG' | 'FG' | 'AC', number[]> & { light: boolean }; size: typeof SIZE; times: number[]; noise: { size: number; data: number[] }; picture: string | null;
}) {
  const gl = Object.assign(document.createElement('canvas'), size).getContext('webgl2', { alpha: false, antialias: false, depth: false })!;
  const program = gl.createProgram();
  const vertex = '#version 300 es\nvoid main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.,0,1);}';
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'the shader does not compile');
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);
  const input = (name: string) => gl.getUniformLocation(program, name);
  gl.uniform2f(input('R'), size.width, size.height);
  gl.uniform1f(input('DIM'), 0);
  gl.uniform1f(input('LIGHT'), colors.light ? 1 : 0);
  for (const name of ['BG', 'FG', 'AC'] as const) gl.uniform3fv(input(name), colors[name].map((value) => value / 255));
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, noise.size, noise.size, 0, gl.RG, gl.UNSIGNED_BYTE, new Uint8Array(noise.data));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.uniform1i(input('NOISE'), 0);
  if (picture) {
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, await createImageBitmap(await (await fetch(picture)).blob(), { imageOrientation: 'flipY' }));
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(input('PIC'), 1);
  }

  const linear = Array.from({ length: 256 }, (_, value) => (value / 255 <= 0.03928 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4));
  const pixels = new Uint8Array(size.width * size.height * 4);
  const darkest = { luminance: 2, at: '' };
  const brightest = { luminance: -1, at: '' };
  for (const time of times) {
    gl.uniform1f(input('T'), time);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.readPixels(0, 0, size.width, size.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    for (let i = 0; i < pixels.length; i += 4) {
      const value = 0.2126 * linear[pixels[i]!]! + 0.7152 * linear[pixels[i + 1]!]! + 0.0722 * linear[pixels[i + 2]!]!;
      const at = () => `rgb(${pixels.slice(i, i + 3).join(' ')}) at time ${time}`;
      if (value < darkest.luminance) Object.assign(darkest, { luminance: value, at: at() });
      if (value > brightest.luminance) Object.assign(brightest, { luminance: value, at: at() });
    }
  }
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return { darkest, brightest };
}

/** Whether what a scene draws at dim 0 depends on the theme at all. */
const followsTheme = (fragment: string) => /\b(BG|FG|AC|LIGHT)\b/.test(fragment.slice(HEAD.length).replace('BG,DIM', ''));

for (const scene of Object.values(scenes)) {
  test(`${scene.id} draws nothing darker or brighter than its bounds`, async ({ page }) => {
    test.setTimeout(120_000);
    const { fragment, picture } = scene;
    const inputs = {
      fragment, size: SIZE, times: TIMES,
      noise: { size: NOISE_SIZE, data: [...noiseTable()] },
      picture: picture ? `data:image/webp;base64,${await readFile(scene.still ? 'tests/browser/picture.webp' : `public${picture.path}`, 'base64')}` : null,
    };
    // The scene's own themes, and one of each kind that it wasn't made for.
    const ids = THEME_IDS.filter((id) => themes[id].defaults.scene === scene.id || (LAYOUT_THEMES as readonly string[]).includes(id));
    const all = ids.flatMap((id) => [...themes[id].defaults.accents, ...HARD_ACCENTS].map((accent) => ({ id, accent })));
    for (const { id, accent } of followsTheme(fragment) ? all : all.slice(0, 1)) {
      const { bg, text, light } = sceneColors(defaultLook(id));
      const colors = { bg, text, accent: parseHex(accent), light };
      const limits = scene.bounds(colors).map((color: Rgb) => luminance(color));
      const { darkest, brightest } = await page.evaluate(draw, { ...inputs, colors: { BG: [...bg], FG: [...text], AC: [...colors.accent], light } });
      const what = `${themes[id].name} with accent ${accent}`;
      expect(brightest.luminance - darkest.luminance, `${what} draws a picture`).toBeGreaterThan(0.01);
      expect(darkest.luminance, `${what}, ${darkest.at}`).toBeGreaterThanOrEqual(Math.min(...limits) - TOLERANCE);
      expect(brightest.luminance, `${what}, ${brightest.at}`).toBeLessThanOrEqual(Math.max(...limits) + TOLERANCE);
    }
  });
}
