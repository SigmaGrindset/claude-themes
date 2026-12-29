import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGuard } from '../../src/guard';
import { createMode } from '../../src/page/mode';

class FakeObserver {
  static current: FakeObserver | null = null;
  disconnected = false;
  constructor(private callback: () => void) {
    FakeObserver.current = this;
  }
  observe() {}
  disconnect() {
    this.disconnected = true;
  }
  fire() {
    if (!this.disconnected) this.callback();
  }
}

function fakeRoot(initial: string | null) {
  let value = initial;
  return {
    getAttribute: () => value,
    setAttribute: (_: string, v: string) => void (value = v),
    removeAttribute: () => void (value = null),
  };
}

/** The page changes the attribute, and the observer reports it. */
const pageSets = (root: ReturnType<typeof fakeRoot>, v: string) => {
  root.setAttribute('data-mode', v);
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
});
