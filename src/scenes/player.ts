import type { Guard } from '../guard';
import { scenes } from './index';
import { createLoop } from './loop';
import { createPainter, type Painter } from './shared';
import type { Scene, SceneView } from './types';

export const CANVAS_ID = 'ct-scene';
const MAX_RATIO = 1.5;
const COMPILE_CHECK_MS = 50;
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

/** The canvas and everything that keeps it going, from the first view of a scene until `end`. */
function createStage(guard: Guard, on: { failed(why: string): void; removed(): void }) {
  const root = document.documentElement;
  const canvas = document.createElement('canvas');
  const listening = new AbortController();
  let scene: Scene;
  let view: SceneView;
  let width = 0;
  let height = 0;
  let gl: WebGL2RenderingContext | null | undefined;
  let painter: Painter | null = null;
  let compileCheck: number | undefined;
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

  /** Until there is a picture the canvas keeps its size but is see-through, so the page color shows. */
  const reveal = (shown: boolean) => canvas.style.setProperty('visibility', shown ? 'visible' : 'hidden', 'important');

  /** Whether the scene can be drawn right now. If it is still compiling, `refresh` runs again soon. */
  const ready = () => {
    if (gl === undefined) {
      gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
      if (!gl) on.failed('WebGL is not available');
    }
    if (!gl || gl.isContextLost()) return false;
    painter ??= createPainter(gl);
    const status = painter.check(scene);
    if (status === 'compiling') compileCheck = window.setTimeout(guard(refresh), COMPILE_CHECK_MS);
    else if (status !== 'ready') on.failed(status.error);
    return status === 'ready';
  };

  /** Brings the canvas in line with the view, the page and the graphics context. */
  const refresh = () => {
    clearTimeout(compileCheck);
    if (!visible()) return loop.stop();
    const drawable = ready();
    if (drawable) loop.redraw();
    else loop.stop();
    reveal(drawable);
  };

  const measure = guard((entries: ResizeObserverEntry[]) => {
    const { contentRect } = entries.at(-1)!;
    const ratio = Math.min(devicePixelRatio, MAX_RATIO);
    const [nextWidth, nextHeight] = [Math.round(contentRect.width * ratio), Math.round(contentRect.height * ratio)];
    // Most changes reach both observers, and one drawing is enough.
    if (nextWidth === width && nextHeight === height) return;
    width = nextWidth;
    height = nextHeight;
    refresh();
  });
  const cssSize = new ResizeObserver(measure);
  const screenSize = new ResizeObserver(measure);

  const keeper = new MutationObserver(
    guard(() => {
      if (canvas.parentNode === root) return;
      const now = Date.now();
      tries = tries.filter((t) => now - t < WINDOW_MS);
      if (tries.length >= MAX_TRIES) return on.removed();
      tries.push(now);
      root.append(canvas);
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
      reveal(false);
      refresh();
    }),
    { signal },
  );
  canvas.addEventListener('webglcontextrestored', guard(refresh), { signal });

  canvas.id = CANVAS_ID;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = STYLE;
  root.append(canvas);
  // Page zoom changes only the size in CSS pixels. A move to a screen with another pixel ratio can change only the size in screen pixels.
  cssSize.observe(canvas);
  screenSize.observe(canvas, { box: 'device-pixel-content-box' });
  keeper.observe(root, { childList: true });

  return {
    show(nextScene: Scene, nextView: SceneView) {
      scene = nextScene;
      view = nextView;
      loop.setMotion(view.motion);
      refresh();
    },
    end() {
      listening.abort();
      cssSize.disconnect();
      screenSize.disconnect();
      keeper.disconnect();
      clearTimeout(compileCheck);
      loop.stop();
      canvas.remove();
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

/** Draws the chosen scene behind the page. Without a view, a scene or WebGL, the page color shows instead. */
export function createPlayer(guard: Guard) {
  let stage: ReturnType<typeof createStage> | null = null;
  let disposed = false;
  let reported = false;

  const end = () => {
    stage?.end();
    stage = null;
  };

  const failed = (why: string) => {
    if (reported) return;
    reported = true;
    console.error('Claude themes shows a plain background on this page.', why);
  };

  return {
    show(view: SceneView | null) {
      if (disposed) return;
      const scene = view && scenes[view.scene];
      if (!scene) return end();
      stage ??= createStage(guard, { failed, removed: end });
      stage.show(scene, view);
    },
    dispose() {
      end();
      disposed = true;
    },
  };
}
