import { describe, expect, it } from 'vitest';
import { createLoop } from '../../src/scenes/loop';

/** A clock with frames at a fixed rate and timers, both run in order by `run`. */
function setup({ hz = 60, visible = true, focused = true } = {}) {
  const page = { visible, focused };
  const draws: { at: number; time: number }[] = [];
  const focusChecks: number[] = [];
  const frames = new Map<number, (now: number) => void>();
  const timers = new Map<number, { at: number; cb: () => void }>();
  let now = 0;
  let id = 0;
  const loop = createLoop({
    draw: (time) => void draws.push({ at: now, time }),
    visible: () => page.visible,
    focused: () => {
      focusChecks.push(now);
      return page.focused;
    },
    raf: (cb) => (frames.set(++id, cb), id),
    cancel: (n) => void frames.delete(n),
    later: (cb, ms) => (timers.set(++id, { at: now + ms, cb }), id),
    cancelLater: (n) => void timers.delete(n),
  });
  const run = (ms: number) => {
    const end = now + ms;
    for (;;) {
      const frame = frames.size ? ((Math.floor((now * hz) / 1000 + 1e-6) + 1) * 1000) / hz : Infinity;
      const timer = Math.min(...[...timers.values()].map((t) => t.at));
      const next = Math.min(frame, timer);
      if (next > end + 1e-6) break;
      now = next;
      for (const [n, t] of [...timers]) {
        if (t.at > now) continue;
        timers.delete(n);
        t.cb();
      }
      if (next !== frame) continue;
      const due = [...frames.values()];
      frames.clear();
      for (const cb of due) cb(now);
    }
    now = end;
  };
  return { loop, page, draws, focusChecks, run, waiting: () => frames.size + timers.size };
}

const steps = (draws: { time: number }[]) => draws.slice(1).map((d, i) => d.time - draws[i]!.time);

describe('loop', () => {
  // A drawing waits for the screen's next frame, so on some screens fewer of them fit into a second.
  for (const [hz, least] of [[60, 28], [75, 25], [100, 25], [144, 28], [165, 25]] as const) {
    it(`draws ${least} to 30 times in a second on a ${hz} Hz screen`, () => {
      const { loop, draws, run } = setup({ hz });
      loop.setMotion(1);
      loop.redraw();
      run(1000);
      const first = draws.length;
      run(1000);
      for (const count of [first, draws.length - first]) {
        expect(count).toBeGreaterThanOrEqual(least);
        expect(count).toBeLessThanOrEqual(30);
      }
    });
  }

  it('starts at time 20 and follows the clock, twice as fast with motion 2', () => {
    const passed = (motion: number) => {
      const { loop, draws, run } = setup();
      loop.setMotion(motion);
      loop.redraw();
      run(10_000);
      expect(draws[0]!.time).toBe(20);
      return draws.at(-1)!.time - 20;
    };
    expect(passed(1)).toBeGreaterThan(9.9);
    expect(passed(1)).toBeLessThanOrEqual(10);
    expect(passed(2)).toBeCloseTo(2 * passed(1));
  });

  it('draws once and schedules nothing with motion 0', () => {
    const { loop, draws, run, waiting } = setup();
    loop.setMotion(0);
    loop.redraw();
    expect(draws).toHaveLength(1);
    expect(waiting()).toBe(0);
    run(5000);
    expect(draws).toHaveLength(1);
  });

  it('stands still when motion goes to 0, and moves again when it comes back', () => {
    const { loop, draws, run, waiting } = setup();
    loop.setMotion(1);
    loop.redraw();
    run(1000);
    loop.setMotion(0);
    loop.redraw();
    const still = draws.length;
    expect(waiting()).toBe(0);
    run(1000);
    expect(draws).toHaveLength(still);
    loop.setMotion(1);
    loop.redraw();
    run(1000);
    expect(draws.length).toBeGreaterThan(still + 20);
  });

  it('draws once per redraw while unfocused, and looks at the focus once a second', () => {
    const { loop, draws, focusChecks, run, waiting } = setup({ focused: false });
    loop.setMotion(1);
    loop.redraw();
    expect(draws).toHaveLength(1);
    run(500);
    loop.redraw();
    expect(draws).toHaveLength(2);
    expect(waiting()).toBe(1);
    focusChecks.length = 0;
    run(10_000);
    expect(draws).toHaveLength(2);
    expect(focusChecks).toHaveLength(10);
  });

  it('stops when the focus goes, and moves again within a second of its return, without any event', () => {
    const { loop, page, draws, run } = setup();
    loop.setMotion(1);
    loop.redraw();
    run(1000);
    page.focused = false;
    run(50);
    const paused = draws.length;
    run(60_000);
    expect(draws).toHaveLength(paused);
    page.focused = true;
    run(1100);
    expect(draws.length).toBeGreaterThan(paused);
    expect(Math.max(...steps(draws))).toBeLessThan(0.1001);
  });

  it('moves on by at most 100 ms after a long gap between frames', () => {
    const { loop, draws, run } = setup({ hz: 1 });
    loop.setMotion(1);
    loop.redraw();
    run(5000);
    expect(draws.length).toBeGreaterThan(2);
    expect(Math.max(...steps(draws))).toBeCloseTo(0.1);
  });

  it('draws and schedules nothing while not visible', () => {
    const { loop, page, draws, run, waiting } = setup({ visible: false });
    loop.setMotion(1);
    loop.redraw();
    expect(waiting()).toBe(0);
    run(5000);
    expect(draws).toHaveLength(0);
    page.visible = true;
    loop.redraw();
    expect(draws).toHaveLength(1);
    expect(waiting()).toBe(1);
  });

  for (const focused of [true, false]) {
    it(`leaves nothing waiting once it is no longer visible, ${focused ? 'focused' : 'unfocused'}`, () => {
      const { loop, page, draws, run, waiting } = setup({ focused });
      loop.setMotion(1);
      loop.redraw();
      run(1500);
      expect(waiting()).toBe(1);
      page.visible = false;
      const before = draws.length;
      run(1000);
      expect(draws).toHaveLength(before);
      expect(waiting()).toBe(0);
    });

    it(`leaves nothing waiting after stop, and a redraw starts it again, ${focused ? 'focused' : 'unfocused'}`, () => {
      const { loop, draws, run, waiting } = setup({ focused });
      loop.setMotion(1);
      loop.redraw();
      run(1500);
      loop.stop();
      const stopped = draws.length;
      expect(waiting()).toBe(0);
      run(5000);
      expect(draws).toHaveLength(stopped);
      loop.redraw();
      expect(draws).toHaveLength(stopped + 1);
      expect(waiting()).toBe(1);
    });
  }

  it('keeps one frame waiting, however often it is redrawn', () => {
    const { loop, draws, run, waiting } = setup();
    loop.setMotion(1);
    for (let i = 0; i < 5; i++) loop.redraw();
    expect(waiting()).toBe(1);
    draws.length = 0;
    run(1000);
    expect(draws.length).toBeLessThanOrEqual(30);
  });
});
