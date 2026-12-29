import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGuard } from '../../src/guard';
import { createMode } from '../../src/page/mode';

class FakeObserver {
  static current: FakeObserver | null = null;
  disconnected = false;
  records = 0;
  constructor(private callback: () => void) {
    FakeObserver.current = this;
  }
  observe() {}
  disconnect() {
    this.disconnected = true;
  }
  /** Every write to the attribute, ours or the page's, leaves a record. */
  record() {
    if (!this.disconnected) this.records++;
  }
  takeRecords() {
    const taken = Array.from({ length: this.records });
    this.records = 0;
    return taken;
  }
  /** The browser delivers the waiting records. */
  fire() {
    if (this.records > 0) {
      this.records = 0;
      this.callback();
    }
  }
}

function fakeRoot(initial: string | null) {
  let value = initial;
  return {
    getAttribute: () => value,
    setAttribute: (_: string, v: string) => {
      value = v;
      FakeObserver.current?.record();
    },
    removeAttribute: () => void (value = null),
  };
}

/** The page changes the attribute, and the observer reports it. */
const pageWrites = (root: ReturnType<typeof fakeRoot>, v: string) => root.setAttribute('data-mode', v);
const pageSets = (root: ReturnType<typeof fakeRoot>, v: string) => {
  pageWrites(root, v);
  FakeObserver.current?.fire();
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('MutationObserver', FakeObserver);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  FakeObserver.current = null;
});

describe('mode', () => {
  it('switches the page mode and gives back the page own choice', () => {
    const root = fakeRoot('dark');
    const mode = createMode(createGuard(() => {}), root);
    mode.set('light');
    expect(root.getAttribute()).toBe('light');
    pageSets(root, 'system');
    expect(root.getAttribute()).toBe('light');
    mode.set(null);
    expect(root.getAttribute()).toBe('system');
    expect(FakeObserver.current?.disconnected).toBe(true);
  });

  it('removes the attribute again when the page had none', () => {
    const root = fakeRoot(null);
    const mode = createMode(createGuard(() => {}), root);
    mode.set('light');
    mode.set(null);
    expect(root.getAttribute()).toBeNull();
  });

  it('gives up after 5 tries in 2 seconds, but not when the page is slower than that', () => {
    const root = fakeRoot('dark');
    const mode = createMode(createGuard(() => {}), root);
    mode.set('light');
    for (let i = 0; i < 20; i++) {
      pageSets(root, 'dark');
      expect(root.getAttribute()).toBe('light');
      vi.advanceTimersByTime(500);
    }
    const fast = fakeRoot('dark');
    const fastMode = createMode(createGuard(() => {}), fast);
    fastMode.set('light');
    for (let i = 0; i < 5; i++) {
      pageSets(fast, 'dark');
      expect(fast.getAttribute()).toBe('light');
      vi.advanceTimersByTime(100);
    }
    pageSets(fast, 'dark');
    expect(fast.getAttribute()).toBe('dark');
    expect(FakeObserver.current?.disconnected).toBe(true);
  });

  it('remembers the page choice even when it writes the value we already show', () => {
    const root = fakeRoot('dark');
    const mode = createMode(createGuard(() => {}), root);
    mode.set('light');
    pageSets(root, 'light');
    mode.set(null);
    expect(root.getAttribute()).toBe('light');
  });

  it('counts records that were waiting before our own write as the page own', () => {
    const root = fakeRoot('dark');
    const mode = createMode(createGuard(() => {}), root);
    mode.set('light');
    pageWrites(root, 'system');
    mode.set('dark');
    expect(root.getAttribute()).toBe('dark');
    mode.set(null);
    expect(root.getAttribute()).toBe('system');
  });

  it('does not take its own writes for the page and so never gives up on them', () => {
    const root = fakeRoot('dark');
    const mode = createMode(createGuard(() => {}), root);
    for (let i = 0; i < 20; i++) mode.set(i % 2 ? 'light' : 'dark');
    expect(FakeObserver.current?.records).toBe(0);
    pageSets(root, root.getAttribute()!);
    expect(FakeObserver.current?.disconnected).toBe(false);
  });

  it('starts over with the same mode after giving up', () => {
    const root = fakeRoot('dark');
    const mode = createMode(createGuard(() => {}), root);
    mode.set('light');
    for (let i = 0; i < 6; i++) pageSets(root, 'dark');
    expect(root.getAttribute()).toBe('dark');
    expect(FakeObserver.current?.disconnected).toBe(true);
    mode.set('light');
    expect(root.getAttribute()).toBe('light');
    pageSets(root, 'dark');
    expect(root.getAttribute()).toBe('light');
    expect(FakeObserver.current?.disconnected).toBe(false);
    mode.set(null);
    expect(root.getAttribute()).toBe('dark');
  });

  describe('after giving up', () => {
    /** The page is dark, Paper is on, the page fights back and the extension gives up. Then the user picks system. */
    const gaveUp = () => {
      const root = fakeRoot('dark');
      const mode = createMode(createGuard(() => {}), root);
      mode.set('light');
      for (let i = 0; i < 6; i++) pageSets(root, 'dark');
      expect(FakeObserver.current?.disconnected).toBe(true);
      root.setAttribute('data-mode', 'system');
      return { root, mode };
    };

    it('leaves the page choice alone on Off', () => {
      const { root, mode } = gaveUp();
      mode.set(null);
      expect(root.getAttribute()).toBe('system');
    });

    it('remembers the page choice when set again with the other mode, then Off', () => {
      const { root, mode } = gaveUp();
      mode.set('dark');
      mode.set(null);
      expect(root.getAttribute()).toBe('system');
    });

    it('remembers the page choice when set again with the same mode, then Off', () => {
      const { root, mode } = gaveUp();
      mode.set('light');
      mode.set(null);
      expect(root.getAttribute()).toBe('system');
    });
  });

  it('keeps a page change that was waiting when the guard tripped', () => {
    const root = fakeRoot('dark');
    const guard = createGuard(() => {});
    const mode = createMode(guard, root);
    mode.set('light');
    pageWrites(root, 'system');
    guard(() => {
      throw new Error('somewhere else');
    })();
    mode.set(null);
    expect(root.getAttribute()).toBe('system');
  });
});
