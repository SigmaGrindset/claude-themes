import { scenes, sceneColors } from '../src/scenes';
import { START_TIME } from '../src/scenes/loop';
import { createPainter, openContext } from '../src/scenes/shared';
import type { Scene } from '../src/scenes/types';
import { defaultLook } from '../src/themes';
import { THEME_IDS } from '../src/themes/types';

const DRAWS = 120;
/** The first ones can be slower. */
const LEFT_OUT = 10;

const median = (values: number[]) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)]!;

/** The chip that draws, and for each scene the median time of a drawing in ms, until the chip is done with it. */
export async function measure(width: number, height: number) {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width, height });
  canvas.style.cssText = 'position:fixed;inset:0';
  document.body.append(canvas);
  const gl = openContext(canvas);
  if (!gl) throw new Error('WebGL is not available');
  const chip = gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')!.UNMASKED_RENDERER_WEBGL) as string;
  const painter = createPainter(gl);
  const pixel = new Uint8Array(4);

  const times: [Scene['id'], number][] = [];
  for (const id of THEME_IDS) {
    const look = defaultLook(id);
    if (look.scene === 'none') continue;
    const scene = scenes[look.scene];
    const { cell = 1 } = scene;
    Object.assign(canvas, { width: Math.round(width / cell), height: Math.round(height / cell) });
    while (painter.check(scene) === 'waiting') await new Promise((resolve) => setTimeout(resolve, 20));
    // Its picture isn't on this computer.
    if (scene.still && painter.check(scene) !== 'ready') continue;
    const view = { colors: sceneColors(look), dim: look.dim };
    const taken = Array.from({ length: DRAWS }, (_, i) => {
      const start = performance.now();
      painter.draw(scene, view, START_TIME + i / 30);
      // Reading waits for the drawing. Without it, this would only measure how long it takes to ask for one.
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      return performance.now() - start;
    });
    times.push([scene.id, median(taken.slice(LEFT_OUT))]);
  }
  return { chip, times };
}
