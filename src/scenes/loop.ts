/** The moment a scene starts at, and the one a still picture shows. */
export const START_TIME = 20;
const MAX_STEP_MS = 100;
const FOCUS_CHECK_MS = 1000;
/** At most 30 frames a second. A frame may come 1 ms early, or a 60 Hz screen would skip to every third one. */
const FRAME_MS = 1000 / 30 - 1;

export function createLoop(o: {
  draw(time: number): void;
  /** Tab shown and canvas not empty: enough for a single draw. */
  visible(): boolean;
  /** Also needed to keep animating. Returning straight into a frame inside the page fires no event, so this is asked again while waiting. */
  focused(): boolean;
  raf(cb: (now: number) => void): number;
  cancel(id: number): void;
  later(cb: () => void, ms: number): number;
  cancelLater(id: number): void;
}) {
  let motion = 0;
  let time = START_TIME;
  let last: number | null = null;
  let frame: number | null = null;
  let check: number | null = null;

  const stop = () => {
    if (frame !== null) o.cancel(frame);
    if (check !== null) o.cancelLater(check);
    frame = check = last = null;
  };

  const animate = () => {
    const wanted = motion > 0 && o.visible();
    const focused = wanted && o.focused();
    if (focused && frame !== null) return;
    stop();
    if (focused) frame = o.raf(tick);
    else if (wanted) check = o.later(animate, FOCUS_CHECK_MS);
  };

  const tick = (now: number) => {
    frame = null;
    if (motion === 0 || !o.visible() || !o.focused()) return animate();
    last ??= now;
    if (now - last >= FRAME_MS) {
      time += (Math.min(now - last, MAX_STEP_MS) / 1000) * motion;
      last = now;
      o.draw(time);
    }
    frame = o.raf(tick);
  };

  return {
    /** Takes effect with the next frame or `redraw`. */
    setMotion(value: number) {
      motion = value;
    },
    /** Draws once if visible, then animates if allowed. */
    redraw() {
      if (o.visible()) o.draw(time);
      animate();
    },
    stop,
  };
}
