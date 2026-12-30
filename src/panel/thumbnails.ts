import { runAll, type Guard } from '../guard';
import { sceneColors, scenes } from '../scenes';
import { START_TIME } from '../scenes/loop';
import { closeContext, createPainter, MAX_RATIO, openContext } from '../scenes/shared';
import { defaultLook, themes } from '../themes';
import { THEME_IDS, type ThemeId } from '../themes/types';

/** One graphics context draws all pictures. Without WebGL there is none. */
function openSource() {
  const canvas = document.createElement('canvas');
  const gl = openContext(canvas);
  return gl && { canvas, gl, painter: createPainter(gl) };
}

/**
 * A small picture of each theme as it comes. The canvases show the theme's background color until they have one.
 * They get it when the panel is open for the first time, because only then they have a size, and keep it while that size stays.
 */
export function createThumbnails(guard: Guard) {
  const canvases = Object.fromEntries(
    THEME_IDS.map((id) => {
      const canvas = document.createElement('canvas');
      canvas.ariaHidden = 'true';
      canvas.style.background = themes[id].colors.bg;
      return [id, canvas];
    }),
  ) as Record<ThemeId, HTMLCanvasElement>;
  /** The sizes of the pictures that are there, and of the ones that are still to be drawn. */
  const drawn = new Map<ThemeId, string>();
  const waiting = new Map<ThemeId, { width: number; height: number }>();
  let source: ReturnType<typeof openSource> = null;
  let frame: number | null = null;

  const end = () => {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    waiting.clear();
    if (source) closeContext(source.gl);
    source = null;
  };

  /** Draws one picture, if one can be drawn already. Stars would be too small to see, so there are none. */
  const drawNext = () => {
    frame = null;
    source ??= openSource();
    if (!source || source.gl.isContextLost()) return end();
    for (const [id, size] of waiting) {
      const look = defaultLook(id);
      const scene = look.scene === 'none' ? null : scenes[look.scene];
      const status = scene && source.painter.check(scene);
      if (status === 'compiling') continue;
      waiting.delete(id);
      if (!scene || status !== 'ready') continue;
      Object.assign(source.canvas, size);
      source.painter.draw(scene, { colors: sceneColors(look), dim: look.dim }, START_TIME);
      Object.assign(canvases[id], size);
      canvases[id].getContext('2d')!.drawImage(source.canvas, 0, 0);
      drawn.set(id, Object.values(size).join());
      break;
    }
    if (waiting.size) frame = requestAnimationFrame(guard(drawNext));
    else end();
  };

  const sizes = new ResizeObserver(
    guard((entries: ResizeObserverEntry[]) => {
      const scale = Math.min(1, MAX_RATIO / devicePixelRatio);
      for (const { target, devicePixelContentBoxSize } of entries) {
        const id = THEME_IDS.find((theme) => canvases[theme] === target)!;
        const { inlineSize, blockSize } = devicePixelContentBoxSize[0]!;
        const size = { width: Math.round(inlineSize * scale), height: Math.round(blockSize * scale) };
        // Empty while the panel is closed.
        if (size.width && size.height && drawn.get(id) !== Object.values(size).join()) waiting.set(id, size);
      }
      if (waiting.size) frame ??= requestAnimationFrame(guard(drawNext));
    }),
  );
  for (const canvas of Object.values(canvases)) sizes.observe(canvas, { box: 'device-pixel-content-box' });

  return {
    canvases,
    dispose: () => runAll(() => sizes.disconnect(), end),
  };
}
