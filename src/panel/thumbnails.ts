import { runAll, type Guard } from '../guard';
import { sceneColors, scenes } from '../scenes';
import { START_TIME } from '../scenes/loop';
import { closeContext, createPainter, MAX_RATIO, openContext } from '../scenes/shared';
import { loadPicture } from '../scenes/textures';
import type { Picture } from '../scenes/types';
import { defaultLook, themes } from '../themes';
import { THEME_IDS, type ThemeId } from '../themes/types';

interface Size { width: number; height: number }
const textOf = ({ width, height }: Size) => `${width},${height}`;

/** One graphics context draws all scenes that are drawn. Without WebGL there is none. */
function openSource() {
  const canvas = document.createElement('canvas');
  const gl = openContext(canvas);
  return gl && { canvas, gl, painter: createPainter(gl) };
}

/**
 * A small picture of each theme as it comes. The canvases show the theme's background color until they have one.
 * They get it when they are shown for the first time, because only then they have a size, and keep it while that size stays. `changed` hears of each.
 */
export function createThumbnails(guard: Guard, changed: (id: ThemeId) => void) {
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
  const waiting = new Map<ThemeId, Size>();
  /** The same for scenes that are a picture. That only has to be made smaller. */
  const shrinking = new Map<ThemeId, Size & { picture: Picture }>();
  let source: ReturnType<typeof openSource> = null;
  let frame: number | null = null;
  let busy = false;

  const end = () => {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    waiting.clear();
    if (source) closeContext(source.gl);
    source = null;
  };

  /** Shows the middle of an image, as much of it as fits. */
  const fill = (id: ThemeId, { width, height }: Size, image: HTMLCanvasElement | ImageBitmap) => {
    const scale = Math.max(width / image.width, height / image.height);
    const [w, h] = [image.width * scale, image.height * scale];
    Object.assign(canvases[id], { width, height });
    canvases[id].getContext('2d')!.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
    drawn.set(id, textOf({ width, height }));
    changed(id);
  };

  /** One after another, because all of them in full size at once would need a lot of memory. */
  const shrinkAll = async () => {
    if (busy) return;
    busy = true;
    // Goes on with the ones that are added meanwhile.
    for (const [id, { picture, ...size }] of shrinking) {
      shrinking.delete(id);
      // Twice as wide as the place, so it also fills one that is higher than the picture.
      const image = await loadPicture(picture.path, { resizeWidth: size.width * 2, resizeQuality: 'high' }).catch(() => null);
      // Without its file the place stays as it is. The page's own scene says what is wrong.
      if (image) fill(id, size, image);
      image?.close();
    }
    busy = false;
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
      if (status === 'waiting') continue;
      waiting.delete(id);
      if (!scene || status !== 'ready') continue;
      Object.assign(source.canvas, size);
      source.painter.draw(scene, { colors: sceneColors(look), dim: look.dim }, START_TIME);
      fill(id, size, source.canvas);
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
        // Empty while they aren't shown.
        if (!size.width || !size.height || drawn.get(id) === textOf(size)) continue;
        const { scene } = themes[id].defaults;
        const { still, picture } = scene === 'none' ? {} : scenes[scene];
        if (still && picture) shrinking.set(id, { ...size, picture });
        else waiting.set(id, size);
      }
      if (shrinking.size) guard(shrinkAll)();
      if (waiting.size) frame ??= requestAnimationFrame(guard(drawNext));
    }),
  );
  for (const canvas of Object.values(canvases)) sizes.observe(canvas, { box: 'device-pixel-content-box' });

  return {
    canvases,
    dispose: () => runAll(() => sizes.disconnect(), () => shrinking.clear(), end),
  };
}
