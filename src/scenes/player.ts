import { runAll, type Guard } from '../guard';
import { scenes } from './index';
import { createLoop } from './loop';
import { closeContext, createPainter, MAX_RATIO, openContext, type Painter } from './shared';
import { drawStars, hasStars, STARS_CLIP, starsOpacity } from './stars';
import type { Scene, SceneView } from './types';

export const CANVAS_ID = 'ct-scene';
export const STARS_ID = 'ct-stars';
const CHECK_MS = 50;
const MAX_TRIES = 5;
const WINDOW_MS = 2000;

/** The page's styles can't change any of this. Our stylesheet sets `--ct-scene` to `block` on the pages that show the scene. */
const STYLE = Object.entries({
  all: 'initial', display: 'var(--ct-scene, none)', visibility: 'hidden', position: 'fixed', inset: 0, width: '100%', height: '100%', 'z-index': -1, 'pointer-events': 'none',
})
  .map(([name, value]) => `${name}:${value} !important`)
  .join(';');

/** Stays true while a frame inside the page has the focus. Playwright always reports focus, so a test build can take it away. */
const focused = () => document.hasFocus() && !(import.meta.env.MODE === 'test' && document.documentElement.hasAttribute('data-ct-test-unfocused'));

function createCanvas(id: string) {
  const canvas = document.createElement('canvas');
  canvas.id = id;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = STYLE;
  return canvas;
}

/** The canvases and everything that keeps them going, from the first view of a scene until `end`. */
function createStage(guard: Guard, on: { failed(why: string): void; removed(): void }) {
  const root = document.documentElement;
  const canvas = createCanvas(CANVAS_ID);
  const stars = createCanvas(STARS_ID);
  const listening = new AbortController();
  let scene: Scene;
  let view: SceneView;
  /** The size of the canvas on the page, in CSS pixels. */
  let box = { width: 0, height: 0 };
  let width = 0;
  let height = 0;
  /** How many of its own pixels the canvas has for each CSS pixel. */
  let ratio = 1;
  /** The canvases this view needs, from bottom to top. */
  let layers = [canvas];
  /** The size and pixel ratio of the stars on the canvas, empty if there are none. */
  let drawnStars = '';
  let gl: WebGL2RenderingContext | null | undefined;
  let painter: Painter | null = null;
  let nextCheck: number | undefined;
  let tries: number[] = [];

  const visible = () => !document.hidden && width > 0 && height > 0;

  const loop = createLoop({
    draw(time) {
      // Resizing clears the canvas, so it only happens right before drawing.
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      painter!.draw(scene, view, time);
    },
    visible,
    focused,
    raf: (cb) => requestAnimationFrame(guard(cb)),
    cancel: (id) => cancelAnimationFrame(id),
    later: (cb, ms) => window.setTimeout(guard(cb), ms),
    cancelLater: (id) => clearTimeout(id),
  });

  /** Until there is a picture the canvases keep their size but are see-through, so the page color shows. */
  const reveal = (shown: boolean) => {
    for (const layer of [canvas, stars]) layer.style.setProperty('visibility', shown ? 'visible' : 'hidden', 'important');
  };

  /** Whether the scene can be drawn right now. If it isn't ready yet, `refresh` runs again soon. */
  const ready = () => {
    if (gl === undefined) {
      gl = openContext(canvas);
      if (!gl) on.failed('WebGL is not available');
    }
    if (!gl || gl.isContextLost()) return false;
    painter ??= createPainter(gl);
    const status = painter.check(scene);
    if (status === 'waiting') nextCheck = window.setTimeout(guard(refresh), CHECK_MS);
    else if (status !== 'ready') on.failed(status.error);
    return status === 'ready';
  };

  /** Brings the canvases in line with the view, the page and the graphics context. */
  const refresh = () => {
    clearTimeout(nextCheck);
    if (!visible()) return loop.stop();
    const drawable = ready();
    if (drawable) loop.redraw();
    else loop.stop();
    const wantedStars = [width, height, ratio].join();
    if (drawable && layers.includes(stars) && drawnStars !== wantedStars) {
      drawStars(stars, width, height, ratio);
      drawnStars = wantedStars;
    }
    reveal(drawable);
  };

  /** Sets the size of the picture for this scene and window. Says whether that is a new one. */
  const fit = () => {
    const { cell } = scene;
    // In pixel art a pixel covers a whole number of pixels of the screen, or many of them would look larger than the others.
    const nextRatio = cell ? devicePixelRatio / Math.max(1, Math.round(cell * devicePixelRatio)) : Math.min(devicePixelRatio, MAX_RATIO);
    const [nextWidth, nextHeight] = [Math.round(box.width * nextRatio), Math.round(box.height * nextRatio)];
    const changed = nextWidth !== width || nextHeight !== height || nextRatio !== ratio;
    [width, height, ratio] = [nextWidth, nextHeight, nextRatio];
    return changed;
  };

  const measure = guard((entries: ResizeObserverEntry[]) => {
    box = entries.at(-1)!.contentRect;
    // Most changes reach both observers, and one drawing is enough.
    if (fit()) refresh();
  });
  const cssSize = new ResizeObserver(measure);
  const screenSize = new ResizeObserver(measure);

  const inPlace = () => layers.every((layer) => layer.parentNode === root);
  /** All of them every time, which also puts them back in order. */
  const place = () => root.append(...layers);

  const keeper = new MutationObserver(
    guard(() => {
      if (inPlace()) return;
      const now = Date.now();
      tries = tries.filter((t) => now - t < WINDOW_MS);
      if (tries.length >= MAX_TRIES) return on.removed();
      tries.push(now);
      place();
      refresh();
    }),
  );

  const { signal } = listening;
  addEventListener('focus', guard(refresh), { signal });
  document.addEventListener('visibilitychange', guard(refresh), { signal });
  canvas.addEventListener(
    'webglcontextlost',
    guard((event: Event) => {
      event.preventDefault(); // Asks the browser to bring it back.
      painter = null;
      drawnStars = '';
      reveal(false);
      refresh();
    }),
    { signal },
  );
  canvas.addEventListener('webglcontextrestored', guard(refresh), { signal });
  // The browser brings the empty canvas of the stars back by itself, maybe later than the other.
  stars.addEventListener(
    'contextrestored',
    guard(() => {
      drawnStars = '';
      refresh();
    }),
    { signal },
  );

  stars.style.setProperty('clip-path', STARS_CLIP, 'important');
  // Page zoom changes only the size in CSS pixels. A move to a screen with another pixel ratio can change only the size in screen pixels.
  cssSize.observe(canvas);
  screenSize.observe(canvas, { box: 'device-pixel-content-box' });
  keeper.observe(root, { childList: true });

  return {
    show(nextScene: Scene, nextView: SceneView) {
      scene = nextScene;
      view = nextView;
      // It was missing at the last view, and may be back.
      if (gl === null) gl = undefined;
      loop.setMotion(view.motion);
      layers = hasStars(view.scene, view.colors.light) ? [canvas, stars] : [canvas];
      if (!layers.includes(stars)) stars.remove();
      stars.style.setProperty('opacity', `${starsOpacity(view.dim)}`, 'important');
      canvas.style.setProperty('image-rendering', scene.cell ? 'pixelated' : 'auto', 'important');
      fit();
      if (!inPlace()) place();
      refresh();
    },
    end() {
      runAll(
        () => listening.abort(),
        () => cssSize.disconnect(),
        () => screenSize.disconnect(),
        () => keeper.disconnect(),
        () => clearTimeout(nextCheck),
        () => loop.stop(),
        () => canvas.remove(),
        () => stars.remove(),
        () => gl && closeContext(gl),
      );
    },
  };
}

/** Draws the chosen scene behind the page. Without a view, a scene or WebGL, the page color shows instead. */
export function createPlayer(guard: Guard) {
  let stage: ReturnType<typeof createStage> | null = null;
  let disposed = false;
  let reported = false;

  const end = () => {
    const ended = stage;
    stage = null;
    ended?.end();
  };

  const failed = (why: string) => {
    if (reported) return;
    reported = true;
    console.error('Claude themes shows a plain background on this page.', why);
  };

  return {
    show(view: SceneView | null) {
      if (disposed) return;
      if (!view || view.scene === 'none') return end();
      stage ??= createStage(guard, { failed, removed: end });
      stage.show(scenes[view.scene], view);
    },
    dispose() {
      disposed = true;
      end();
    },
  };
}
