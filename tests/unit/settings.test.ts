import { fakeBrowser } from 'wxt/testing/fake-browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGuard, type Guard } from '../../src/guard';
import { clean, createStore, FIRST_RUN, LIMITS, resolve, type Settings } from '../../src/settings';
import { defaultLook } from '../../src/themes';
import { THEME_IDS } from '../../src/themes/types';

const on = (theme: Settings['theme'], tweaks: Settings['tweaks'] = {}): Settings => ({ on: true, theme, material: 'tint', floating: false, tweaks });

describe('clean', () => {
  it('gives the first-run settings for anything unusable', () => {
    expect(clean(undefined)).toEqual(FIRST_RUN);
    expect(clean('junk')).toEqual(FIRST_RUN);
    expect(clean({ theme: 'neon' })).toEqual(FIRST_RUN);
  });

  it('drops bad single values and keeps the good ones', () => {
    const raw = { theme: 'aurora', tweaks: { aurora: { width: 9999, dim: 0.2, accent: 'red', font: 'comic' } } };
    expect(clean(raw)).toEqual(on('aurora', { aurora: { dim: 0.2 } }));
  });

  it('drops numbers outside the limits instead of clamping them, and numbers that are not finite', () => {
    const tweaks = (t: object) => clean({ theme: 'paper', tweaks: { paper: t } }).tweaks.paper;
    expect(tweaks({ width: 559, dim: 0.91, through: 1.01, motion: 2.1 })).toBeUndefined();
    expect(tweaks({ width: Infinity, dim: NaN, through: null, motion: '1' })).toBeUndefined();
    expect(tweaks({ width: 560, dim: 0.9, through: 1, motion: 0 })).toEqual({ width: 560, dim: 0.9, through: 1, motion: 0 });
    expect(LIMITS.width).toEqual([560, 1100]);
  });

  it('takes an accent only as # and six hex digits, stored lowercase', () => {
    const accent = (value: unknown) => clean({ tweaks: { minimal: { accent: value } } }).tweaks.minimal?.accent;
    expect(accent('#A8482C')).toBe('#a8482c');
    for (const bad of ['#fff', '#12345', '#1234567', 'a8482c', '#gg0000', ' #a8482c', 7]) expect(accent(bad)).toBeUndefined();
  });

  it('keeps theme aurora and its tweaks, and drops unknown keys and unknown themes', () => {
    const result = clean({ on: false, theme: 'aurora', extra: 1, tweaks: { aurora: { scene: 'dunes', extra: 1 }, neon: { dim: 0.1 } } });
    expect(result).toEqual({ ...on('aurora', { aurora: { scene: 'dunes' } }), on: false });
  });

  it('keeps a material and a shape it knows, and starts with see-through panels up to the edges', () => {
    expect(clean({ material: 'glass', floating: true })).toMatchObject({ material: 'glass', floating: true });
    for (const bad of [{}, { material: 'fade', floating: 'yes' }, { material: 1, floating: 1 }]) expect(clean(bad)).toMatchObject({ material: 'tint', floating: false });
  });

  it('keeps how much more or less shows through the panels', () => {
    const behind = (value: unknown) => clean({ tweaks: { paper: { behind: value } } }).tweaks.paper?.behind;
    expect([behind(-0.3), behind(1)]).toEqual([-0.3, 1]);
    for (const bad of [2, -1.1, '0', NaN]) expect(behind(bad)).toBeUndefined();
  });

  it('forgets a background that an earlier version saved, and keeps the rest', () => {
    vi.stubEnv('MODE', 'production');
    try {
      expect(clean({ theme: 'aurora', tweaks: { aurora: { scene: 'dunes', dim: 0.2 }, paper: { scene: 'none' } } })).toEqual(on('aurora', { aurora: { dim: 0.2 } }));
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('serializes equal settings the same, whatever the order of the keys', () => {
    const a = clean({ theme: 'paper', tweaks: { paper: { dim: 0.1, width: 700 } } });
    const b = clean({ tweaks: { paper: { width: 700, dim: 0.1 } }, theme: 'paper' });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});

describe('resolve', () => {
  it('uses the theme defaults and returns null when off', () => {
    const look = resolve(on('paper'), false)!;
    expect(look.theme.id).toBe('paper');
    expect(look).toMatchObject({ scene: 'paper', accent: '#0f6283', font: 'theme', width: 720, dim: 0, through: 0.38, motion: 0 });
    expect(resolve({ ...on('paper'), on: false }, false)).toBeNull();
  });

  it('applies the tweaks of the chosen theme', () => {
    const look = resolve(on('paper', { paper: { accent: '#a8482c', width: 800, dim: 0.3, through: 0, font: 'mono', scene: 'none' } }), false)!;
    expect(look).toMatchObject({ accent: '#a8482c', width: 800, dim: 0.3, through: 0, font: 'mono', scene: 'none' });
  });

  it('gives motion 0 under reduced motion unless the user set motion', () => {
    expect(resolve(on('paper'), true)!.motion).toBe(0);
    expect(resolve(on('paper', { paper: { motion: 1.5 } }), true)!.motion).toBe(1.5);
    expect(resolve(on('paper', { paper: { motion: 1.5 } }), false)!.motion).toBe(1.5);
  });

  it('gives every theme its own defaults and tweaks, and shows Minimal on the first run', () => {
    expect(resolve(FIRST_RUN, false)).toEqual(defaultLook('minimal'));
    for (const id of THEME_IDS) expect(resolve(on(id), false)).toEqual(defaultLook(id));
    const tweaks = { aurora: { width: 900 }, paper: { width: 650 } };
    expect((['minimal', 'aurora', 'paper'] as const).map((id) => resolve(on(id, tweaks), false)!.width)).toEqual([800, 900, 650]);
    expect(resolve(on('aurora'), true)!.motion).toBe(0);
  });
});

describe('store', () => {
  let copy: Map<string, string>;
  let copyBroken: boolean;
  let pagehide: (() => void)[];
  let guard: Guard;

  const storage = () => fakeBrowser.storage.local;
  const saved = async () => (await storage().get('settings')).settings as Settings;
  const flush = () => vi.advanceTimersByTimeAsync(0);

  beforeEach(() => {
    vi.useFakeTimers();
    fakeBrowser.reset();
    guard = createGuard((error) => {
      throw error;
    });
    copy = new Map();
    copyBroken = false;
    pagehide = [];
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => {
        if (copyBroken) throw new Error('blocked');
        return copy.get(key) ?? null;
      },
      setItem: (key: string, value: string) => {
        if (copyBroken) throw new Error('blocked');
        copy.set(key, value);
      },
    });
    vi.stubGlobal('addEventListener', (type: string, listener: () => void) => {
      if (type === 'pagehide') pagehide.push(listener);
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('starts from the page copy at once, and knows when there is none', () => {
    expect(createStore(guard).start()).toBeNull();
    copy.set('claude-themes', JSON.stringify(on('paper', { paper: { dim: 0.2 } })));
    const store = createStore(guard);
    expect(store.start()).toEqual(on('paper', { paper: { dim: 0.2 } }));
    expect(store.current).toEqual(on('paper', { paper: { dim: 0.2 } }));
  });

  it('treats a corrupt or blocked copy as no copy', () => {
    for (const bad of ['not json', '5', '"x"', 'null', '[]', '{"theme":"paper"}']) {
      copy.set('claude-themes', bad);
      expect(createStore(guard).start()).toBeNull();
    }
    copyBroken = true;
    const store = createStore(guard);
    expect(store.start()).toBeNull();
    expect(() => store.update((s) => ({ ...s, on: false }))).not.toThrow();
    expect(store.current.on).toBe(false);
  });

  it('loads from chrome.storage.local, which wins over the copy, and corrects the copy', async () => {
    copy.set('claude-themes', JSON.stringify({ ...on('paper'), on: false }));
    await storage().set({ settings: on('paper', { paper: { width: 800 } }) });
    const store = createStore(guard);
    const heard: Settings[] = [];
    store.subscribe((s) => {
      heard.push(s);
    });
    store.start();
    await store.load();
    expect(store.current).toEqual(on('paper', { paper: { width: 800 } }));
    expect(heard).toEqual([store.current]);
    expect(JSON.parse(copy.get('claude-themes')!)).toEqual(store.current);
  });

  it('tells listeners after load when there was no copy, even if nothing is saved, and writes the copy', async () => {
    const store = createStore(guard);
    const heard: Settings[] = [];
    store.subscribe((s) => {
      heard.push(s);
    });
    expect(store.start()).toBeNull();
    await store.load();
    expect(heard).toEqual([FIRST_RUN]);
    expect(JSON.parse(copy.get('claude-themes')!)).toEqual(FIRST_RUN);
  });

  it('stays quiet after load when the copy agrees', async () => {
    await storage().set({ settings: on('paper') });
    copy.set('claude-themes', JSON.stringify(on('paper')));
    const store = createStore(guard);
    const heard = vi.fn();
    store.subscribe(heard);
    store.start();
    await store.load();
    expect(heard).not.toHaveBeenCalled();
  });

  it('falls back to the saved settings when the copy is corrupt', async () => {
    copy.set('claude-themes', '{broken');
    await storage().set({ settings: on('paper') });
    const store = createStore(guard);
    const heard = vi.fn();
    store.subscribe(heard);
    expect(store.start()).toBeNull();
    await store.load();
    expect(heard).toHaveBeenCalledWith(on('paper'));
    expect(JSON.parse(copy.get('claude-themes')!)).toEqual(on('paper'));
  });

  it('writes the first change at once, groups later ones to one write per 200 ms, and writes the copy every time', async () => {
    const store = createStore(guard);
    await store.load();
    const set = vi.spyOn(storage(), 'set');
    store.update((s) => ({ ...s, theme: 'paper' }));
    expect(set).toHaveBeenCalledTimes(1);
    store.update((s) => ({ ...s, tweaks: { paper: { dim: 0.1 } } }));
    expect(JSON.parse(copy.get('claude-themes')!).tweaks).toEqual({ paper: { dim: 0.1 } });
    store.update((s) => ({ ...s, tweaks: { paper: { dim: 0.2 } } }));
    store.update((s) => ({ ...s, tweaks: { paper: { dim: 0.3 } } }));
    await vi.advanceTimersByTimeAsync(199);
    expect(set).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(set).toHaveBeenCalledTimes(2);
    expect((await saved()).tweaks).toEqual({ paper: { dim: 0.3 } });
    await vi.advanceTimersByTimeAsync(1000);
    expect(set).toHaveBeenCalledTimes(2);
    store.update((s) => ({ ...s, on: false }));
    expect(set).toHaveBeenCalledTimes(3);
  });

  it('cleans what a change returns, and does nothing for a change that changes nothing', () => {
    const store = createStore(guard);
    const heard = vi.fn();
    store.subscribe(heard);
    store.update((s) => ({ ...s, tweaks: { minimal: { width: 99999 } } }));
    expect(store.current).toEqual(FIRST_RUN);
    store.update((s) => s);
    expect(heard).not.toHaveBeenCalled();
    expect(copy.size).toBe(0);
  });

  it('writes a waiting change on pagehide, so a quick refresh loses nothing', async () => {
    const store = createStore(guard);
    await store.load();
    store.update((s) => ({ ...s, theme: 'paper' }));
    store.update((s) => ({ ...s, tweaks: { paper: { width: 900 } } }));
    expect(await saved()).toEqual(on('paper'));
    pagehide.forEach((f) => f());
    await flush();
    expect(await saved()).toEqual(on('paper', { paper: { width: 900 } }));
    const set = vi.spyOn(storage(), 'set');
    pagehide.forEach((f) => f());
    await vi.advanceTimersByTimeAsync(1000);
    expect(set).not.toHaveBeenCalled();
  });

  it('shows a change saved elsewhere, without saving it again', async () => {
    const store = createStore(guard);
    const heard = vi.fn();
    store.subscribe(heard);
    const set = vi.spyOn(storage(), 'set');
    await storage().set({ settings: on('paper', { paper: { dim: 0.4 } }) });
    await flush();
    expect(heard).toHaveBeenCalledTimes(1);
    expect(store.current).toEqual(on('paper', { paper: { dim: 0.4 } }));
    expect(JSON.parse(copy.get('claude-themes')!)).toEqual(store.current);
    await vi.advanceTimersByTimeAsync(1000);
    expect(set).toHaveBeenCalledTimes(1);
  });

  it('does not answer the echo of its own save, so two tabs cannot pass a change back and forth', async () => {
    const a = createStore(guard);
    await a.load();
    const b = createStore(guard);
    await b.load();
    const heardA = vi.fn();
    const heardB = vi.fn();
    a.subscribe(heardA);
    b.subscribe(heardB);
    const set = vi.spyOn(storage(), 'set');
    a.update((s) => ({ ...s, theme: 'paper' }));
    await vi.advanceTimersByTimeAsync(2000);
    expect(set).toHaveBeenCalledTimes(1);
    expect(heardA).toHaveBeenCalledTimes(1);
    expect(heardB).toHaveBeenCalledTimes(1);
    expect(b.current).toEqual(on('paper'));
  });

  it('ignores an incoming change while its own save is waiting', async () => {
    const store = createStore(guard);
    await store.load();
    store.update((s) => ({ ...s, theme: 'paper' }));
    store.update((s) => ({ ...s, tweaks: { paper: { width: 900 } } }));
    await storage().set({ settings: on('dunes') });
    await flush();
    expect(store.current).toEqual(on('paper', { paper: { width: 900 } }));
    await vi.advanceTimersByTimeAsync(200);
    expect(await saved()).toEqual(on('paper', { paper: { width: 900 } }));
  });

  it('keeps a change made before load finished', async () => {
    await storage().set({ settings: on('dunes') });
    const store = createStore(guard);
    store.start();
    const loading = store.load();
    store.update((s) => ({ ...s, theme: 'paper' }));
    store.update((s) => ({ ...s, on: false }));
    await loading;
    expect(store.current).toEqual({ ...on('paper'), on: false });
  });

  describe('a change made before load finished', () => {
    it('is not reverted, and is saved on top of what was stored, with a copy', async () => {
      const stored = on('paper', { paper: { dim: 0.1 } });
      await storage().set({ settings: stored });
      copy.set('claude-themes', JSON.stringify(on('paper')));
      const store = createStore(guard);
      const heard: Settings[] = [];
      store.subscribe((s) => {
        heard.push(s);
      });
      store.start();
      const set = vi.spyOn(storage(), 'set');
      const loading = store.load();
      store.update((s) => ({ ...s, on: false }));
      expect(set).not.toHaveBeenCalled();
      await loading;
      const expected = { ...stored, on: false };
      expect(store.current).toEqual(expected);
      expect(heard.every((s) => !s.on)).toBe(true);
      expect(heard.at(-1)).toEqual(expected);
      expect(JSON.parse(copy.get('claude-themes')!)).toEqual(expected);
      expect(set).toHaveBeenCalledTimes(1);
      expect(await saved()).toEqual(expected);
    });

    it('keeps the saved tweaks of other themes, without a copy', async () => {
      await storage().set({ settings: on('paper', { aurora: { dim: 0.2 }, paper: { width: 800 } }) });
      const store = createStore(guard);
      expect(store.start()).toBeNull();
      const loading = store.load();
      store.update((s) => ({ ...s, on: false }));
      await loading;
      expect(await saved()).toEqual({ ...on('paper', { aurora: { dim: 0.2 }, paper: { width: 800 } }), on: false });
    });

    it('uses a newer stored value that arrived before the reply as the base', async () => {
      const store = createStore(guard);
      store.start();
      let reply!: (value: unknown) => void;
      vi.spyOn(storage(), 'get').mockImplementationOnce(() => new Promise((resolve) => (reply = resolve)) as never);
      const loading = store.load();
      store.update((s) => ({ ...s, on: false }));
      await storage().set({ settings: on('dunes', { dunes: { dim: 0.5 } }) });
      await flush();
      expect(store.current.on).toBe(false);
      reply({ settings: on('paper') });
      await loading;
      expect(await saved()).toEqual({ ...on('dunes', { dunes: { dim: 0.5 } }), on: false });
    });

    it('takes a stored value that arrives before the reply at once when nothing was changed', async () => {
      const store = createStore(guard);
      store.start();
      vi.spyOn(storage(), 'get').mockImplementationOnce(() => new Promise(() => {}) as never);
      void store.load();
      await storage().set({ settings: on('paper') });
      await flush();
      expect(store.current).toEqual(on('paper'));
    });
  });

  it('still corrects the copy when load finishes after the guard has tripped', async () => {
    copy.set('claude-themes', JSON.stringify({ ...on('paper'), on: false }));
    await storage().set({ settings: on('paper') });
    const onError = vi.fn();
    const tripped = createGuard(onError);
    const store = createStore(tripped);
    store.start();
    const loading = store.load();
    tripped(() => {
      throw new Error('showing failed');
    })();
    await loading;
    expect(onError).toHaveBeenCalledTimes(1);
    expect(JSON.parse(copy.get('claude-themes')!)).toEqual(on('paper'));
  });

  describe('in a tab that is older than the extension', () => {
    const onError = vi.fn();
    const fail = () => {
      throw new Error('Extension context invalidated.');
    };
    /** As Chrome does it: there is no id anymore, and each call throws. */
    const disconnect = () => {
      vi.spyOn(fakeBrowser.runtime, 'id', 'get').mockReturnValue(undefined as never);
      vi.spyOn(storage(), 'set').mockImplementation(fail);
    };
    const open = async () => {
      onError.mockClear();
      await storage().set({ settings: on('paper') });
      const store = createStore(createGuard(onError));
      await store.load();
      return store;
    };
    const setTheme = (store: Awaited<ReturnType<typeof open>>, theme: Settings['theme']) => store.update((s) => ({ ...s, theme }));
    /** The page's copy and storage. */
    const kept = async () => [JSON.parse(copy.get('claude-themes')!), await saved()];

    it('shows every change and keeps none', async () => {
      const store = await open();
      const heard: string[] = [];
      store.subscribe((s) => void heard.push(s.theme));
      disconnect();
      // From a newer tab.
      copy.set('claude-themes', JSON.stringify(on('minimal')));
      for (const theme of ['aurora', 'dunes'] as const) setTheme(store, theme);
      await vi.advanceTimersByTimeAsync(1000);
      pagehide.forEach((f) => f());
      await flush();
      expect(heard).toEqual(['aurora', 'dunes']);
      expect(await kept()).toEqual([on('minimal'), on('paper')]);
      expect(store.connected).toBe(false);
      expect(onError).not.toHaveBeenCalled();
    });

    it.each<[string, () => unknown]>([
      ['its turn comes', () => vi.advanceTimersByTimeAsync(200)],
      ['the page goes away', () => pagehide.forEach((f) => f())],
    ])('takes a waiting change back out of the copy when %s', async (_, happens) => {
      const store = await open();
      setTheme(store, 'aurora');
      setTheme(store, 'dunes');
      await flush();
      disconnect();
      setTheme(store, 'minimal');
      await happens();
      await flush();
      expect(store.current).toEqual(on('minimal'));
      expect(await kept()).toEqual([on('aurora'), on('aurora')]);
      expect(onError).not.toHaveBeenCalled();
    });

    it('leaves in the copy what another tab has saved while a change was waiting', async () => {
      const store = await open();
      setTheme(store, 'aurora');
      setTheme(store, 'dunes');
      await flush();
      await storage().set({ settings: on('minimal') });
      await flush();
      disconnect();
      await vi.advanceTimersByTimeAsync(200);
      expect(store.current).toEqual(on('dunes'));
      expect(await kept()).toEqual([on('minimal'), on('minimal')]);
    });

    it('notices it when the connection goes right before the save, and tells the listeners again', async () => {
      const store = await open();
      const heard: boolean[] = [];
      store.subscribe(() => void heard.push(store.connected));
      vi.spyOn(storage(), 'set').mockImplementation(() => {
        disconnect();
        return fail();
      });
      setTheme(store, 'aurora');
      await flush();
      expect(heard).toEqual([true, false]);
      expect(store.current).toEqual(on('aurora'));
      expect(await kept()).toEqual([on('paper'), on('paper')]);
      expect(onError).not.toHaveBeenCalled();
    });

    it('also takes a change back that was made before load finished', async () => {
      await storage().set({ settings: on('paper') });
      const store = createStore(guard);
      const loading = store.load();
      setTheme(store, 'aurora');
      disconnect();
      await loading;
      await flush();
      expect(store.current).toEqual(on('aurora'));
      expect(await kept()).toEqual([on('paper'), on('paper')]);
    });
  });

  it('takes a save that fails while the extension is there for an error, and takes the change back out of the copy', async () => {
    const onError = vi.fn();
    const store = createStore(createGuard(onError));
    await store.load();
    vi.spyOn(storage(), 'set').mockRejectedValue(new Error('disk full'));
    store.update((s) => ({ ...s, on: false }));
    await flush();
    expect(onError).toHaveBeenCalledExactlyOnceWith(new Error('disk full'));
    expect(JSON.parse(copy.get('claude-themes')!)).toEqual(FIRST_RUN);
  });

  it('calls listeners through the guard', () => {
    const onError = vi.fn();
    const store = createStore(createGuard(onError));
    store.subscribe(() => {
      throw new Error('listener');
    });
    store.update((s) => ({ ...s, on: false }));
    expect(onError).toHaveBeenCalledTimes(1);
  });
});
