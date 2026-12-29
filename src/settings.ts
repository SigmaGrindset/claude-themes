import { browser } from 'wxt/browser';
import type { Hex } from './color';
import type { Guard } from './guard';
import { defaultLook, themes } from './themes';
import type { SceneId, Theme, ThemeId } from './themes/types';

export interface Look {
  theme: Theme;
  scene: SceneId;
  accent: Hex;
  font: 'theme' | 'system' | 'figtree' | 'literata' | 'mono';
  width: number;
  dim: number;
  motion: number;
}

export interface Tweaks { scene?: SceneId; accent?: Hex; font?: Look['font']; width?: number; dim?: number; motion?: number }
export interface Settings { on: boolean; theme: ThemeId; tweaks: Partial<Record<ThemeId, Tweaks>> }

export const FIRST_RUN: Settings = { on: true, theme: 'minimal', tweaks: {} };
export const LIMITS = { width: [560, 1100], dim: [0, 0.9], motion: [0, 2] } as const;

const STORAGE_KEY = 'settings';
const COPY_KEY = 'claude-themes';
const SAVE_EVERY_MS = 200;

const THEME_IDS = ['minimal', 'aurora', 'paper', 'dunes'] as const satisfies readonly ThemeId[];
const SCENES = ['contour', 'aurora', 'paper', 'dunes', 'none'] as const satisfies readonly SceneId[];
const FONTS = ['theme', 'system', 'figtree', 'literata', 'mono'] as const satisfies readonly Look['font'][];

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const oneOf = <T extends string>(list: readonly T[], value: unknown): value is T => typeof value === 'string' && (list as readonly string[]).includes(value);
const inRange = (value: unknown, [min, max]: readonly [number, number]): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;

function cleanTweaks(raw: unknown): Tweaks | null {
  if (!isObject(raw)) return null;
  const tweaks: Tweaks = {};
  if (oneOf(SCENES, raw.scene)) tweaks.scene = raw.scene;
  if (typeof raw.accent === 'string' && /^#[0-9a-f]{6}$/i.test(raw.accent)) tweaks.accent = raw.accent.toLowerCase() as Hex;
  if (oneOf(FONTS, raw.font)) tweaks.font = raw.font;
  if (inRange(raw.width, LIMITS.width)) tweaks.width = raw.width;
  if (inRange(raw.dim, LIMITS.dim)) tweaks.dim = raw.dim;
  if (inRange(raw.motion, LIMITS.motion)) tweaks.motion = raw.motion;
  return Object.keys(tweaks).length ? tweaks : null;
}

/** Keeps what is valid and drops the rest. The result always has the same key order, so equal settings serialize equally. */
export function clean(raw: unknown): Settings {
  const source = isObject(raw) ? raw : {};
  const tweaks: Settings['tweaks'] = {};
  const given = isObject(source.tweaks) ? source.tweaks : {};
  for (const id of THEME_IDS) {
    const entry = cleanTweaks(given[id]);
    if (entry) tweaks[id] = entry;
  }
  return {
    on: typeof source.on === 'boolean' ? source.on : FIRST_RUN.on,
    theme: oneOf(THEME_IDS, source.theme) ? source.theme : FIRST_RUN.theme,
    tweaks,
  };
}

/** Only Paper exists so far, so a theme that is missing from `themes` shows as Paper, with Paper's own tweaks. */
export function resolve(settings: Settings, reducedMotion: boolean): Look | null {
  if (!settings.on) return null;
  const id: ThemeId = themes[settings.theme] ? settings.theme : 'paper';
  const base = defaultLook(id);
  const tweaks = settings.tweaks[id] ?? {};
  return {
    ...base,
    scene: tweaks.scene ?? base.scene,
    accent: tweaks.accent ?? base.accent,
    font: tweaks.font ?? base.font,
    width: tweaks.width ?? base.width,
    dim: tweaks.dim ?? base.dim,
    motion: tweaks.motion ?? (reducedMotion ? 0 : base.motion),
  };
}

const same = (a: Settings, b: Settings) => JSON.stringify(a) === JSON.stringify(b);

export function createStore(guard: Guard) {
  let current: Settings = FIRST_RUN;
  let hadCopy = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let waiting = false;
  let loaded = false;
  /** Changes made before load finished, applied on top of what is stored once it arrives. */
  const kept: ((settings: Settings) => Settings)[] = [];
  /** A stored value that arrived before the load reply, and is newer than it. */
  let newer: Settings | null = null;
  const listeners: ((settings: Settings) => void)[] = [];

  const notify = () => listeners.forEach((listener) => listener(current));

  /** Reading or writing local storage can be blocked. Then there is simply no copy. */
  const writeCopy = () => {
    try {
      const text = JSON.stringify(current);
      if (localStorage.getItem(COPY_KEY) !== text) localStorage.setItem(COPY_KEY, text);
    } catch {
      // No copy this time.
    }
  };

  const adopt = (next: Settings, alwaysNotify: boolean) => {
    const changed = !same(next, current);
    current = next;
    writeCopy();
    if (changed || alwaysNotify) notify();
  };

  const write = () => {
    waiting = false;
    const value = current;
    guard(async () => {
      await browser.storage.local.set({ [STORAGE_KEY]: value });
    })();
    timer = setTimeout(
      guard(() => {
        timer = null;
        if (waiting) write();
      }),
      SAVE_EVERY_MS,
    );
  };

  const save = () => {
    if (timer) waiting = true;
    else write();
  };

  addEventListener(
    'pagehide',
    guard(() => {
      if (!waiting) return;
      if (timer) clearTimeout(timer);
      write();
    }),
  );

  browser.storage.onChanged.addListener(
    guard((changes, area) => {
      if (area !== 'local' || !changes[STORAGE_KEY] || waiting) return;
      const incoming = clean(changes[STORAGE_KEY].newValue);
      if (!loaded) {
        newer = incoming;
        if (kept.length) return;
      }
      adopt(incoming, false);
    }),
  );

  return {
    get current() {
      return current;
    },
    start(): Settings | null {
      try {
        const raw = localStorage.getItem(COPY_KEY);
        if (raw === null) return null;
        const parsed: unknown = JSON.parse(raw);
        if (!isObject(parsed) || typeof parsed.on !== 'boolean') return null;
        current = clean(parsed);
        hadCopy = true;
        return current;
      } catch {
        return null;
      }
    },
    async load() {
      const stored = await browser.storage.local.get(STORAGE_KEY);
      const base = newer ?? clean(stored[STORAGE_KEY]);
      loaded = true;
      newer = null;
      if (!kept.length) return adopt(base, !hadCopy);
      const shown = current;
      current = kept.splice(0).reduce((settings, change) => clean(change(settings)), base);
      writeCopy();
      if (!same(current, shown)) notify();
      save();
    },
    update(change: (settings: Settings) => Settings) {
      const next = clean(change(current));
      if (same(next, current)) return;
      current = next;
      writeCopy();
      notify();
      if (loaded) save();
      else kept.push(change);
    },
    subscribe(listener: (settings: Settings) => void) {
      listeners.push(guard(listener));
    },
  };
}
export type Store = ReturnType<typeof createStore>;
