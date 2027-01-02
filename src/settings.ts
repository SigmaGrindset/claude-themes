import { browser } from 'wxt/browser';
import type { Hex } from './color';
import type { Guard } from './guard';
import { MATERIALS, type Material } from './material';
import { defaultLook } from './themes';
import { SCENE_IDS, THEME_IDS, type SceneId, type Theme, type ThemeId } from './themes/types';

export const FONT_CHOICES = ['theme', 'system', 'figtree', 'literata', 'mono'] as const;

export interface Look {
  theme: Theme;
  material: Material;
  /** The sidebar and the title bar as cards of their own, instead of up to the edges. Bare has none. */
  floating: boolean;
  scene: SceneId;
  accent: Hex;
  font: (typeof FONT_CHOICES)[number];
  width: number;
  dim: number;
  /** How much of the scene shows behind the text of a chat, from 0 to 1, in a theme with a sheet. */
  through: number;
  /** How much more or less of the scene shows through the parts made of `material` than that one starts with. */
  behind: number;
  motion: number;
}

export interface Tweaks { scene?: SceneId; accent?: Hex; font?: Look['font']; width?: number; dim?: number; through?: number; behind?: number; motion?: number }
export interface Settings { on: boolean; theme: ThemeId; material: Material; floating: boolean; tweaks: Partial<Record<ThemeId, Tweaks>> }

export const FIRST_RUN: Settings = { on: true, theme: 'minimal', material: 'tint', floating: false, tweaks: {} };
export const LIMITS = { width: [560, 1100], dim: [0, 0.9], through: [0, 1], behind: [-1, 1], motion: [0, 2] } as const;

const STORAGE_KEY = 'settings';
const COPY_KEY = 'claude-themes';
const SAVE_EVERY_MS = 200;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const oneOf = <T extends string>(list: readonly T[], value: unknown): value is T => typeof value === 'string' && (list as readonly string[]).includes(value);
const inRange = (value: unknown, [min, max]: readonly [number, number]): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;

function cleanTweaks(raw: unknown): Tweaks | null {
  if (!isObject(raw)) return null;
  const tweaks: Tweaks = {};
  // Each theme has its own scene. Only the tests pick another, or none. An earlier version let the user do it too.
  if (import.meta.env.MODE === 'test' && oneOf(SCENE_IDS, raw.scene)) tweaks.scene = raw.scene;
  if (typeof raw.accent === 'string' && /^#[0-9a-f]{6}$/i.test(raw.accent)) tweaks.accent = raw.accent.toLowerCase() as Hex;
  if (oneOf(FONT_CHOICES, raw.font)) tweaks.font = raw.font;
  if (inRange(raw.width, LIMITS.width)) tweaks.width = raw.width;
  if (inRange(raw.dim, LIMITS.dim)) tweaks.dim = raw.dim;
  if (inRange(raw.through, LIMITS.through)) tweaks.through = raw.through;
  if (inRange(raw.behind, LIMITS.behind)) tweaks.behind = raw.behind;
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
    material: oneOf(MATERIALS, source.material) ? source.material : FIRST_RUN.material,
    floating: typeof source.floating === 'boolean' ? source.floating : FIRST_RUN.floating,
    tweaks,
  };
}

export function resolve(settings: Settings, reducedMotion: boolean): Look | null {
  if (!settings.on) return null;
  const base = defaultLook(settings.theme);
  const tweaks = settings.tweaks[settings.theme] ?? {};
  return {
    ...base,
    material: settings.material,
    floating: settings.floating,
    scene: tweaks.scene ?? base.scene,
    accent: tweaks.accent ?? base.accent,
    font: tweaks.font ?? base.font,
    width: tweaks.width ?? base.width,
    dim: tweaks.dim ?? base.dim,
    through: tweaks.through ?? base.through,
    behind: tweaks.behind ?? base.behind,
    motion: tweaks.motion ?? (reducedMotion ? 0 : base.motion),
  };
}

/** False in a tab that is older than the extension. Loading a new build cuts such a tab off until it is refreshed, and every save fails there. */
const connected = () => browser.runtime?.id !== undefined;

const same = (a: Settings, b: Settings) => JSON.stringify(a) === JSON.stringify(b);

export function createStore(guard: Guard) {
  let current: Settings = FIRST_RUN;
  /** What storage has, as far as this tab knows. */
  let saved: Settings = FIRST_RUN;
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
  const writeCopy = (settings: Settings) => {
    try {
      const text = JSON.stringify(settings);
      if (localStorage.getItem(COPY_KEY) !== text) localStorage.setItem(COPY_KEY, text);
    } catch {
      // No copy this time.
    }
  };

  const adopt = (next: Settings, alwaysNotify: boolean) => {
    const changed = !same(next, current);
    current = saved = next;
    writeCopy(current);
    if (changed || alwaysNotify) notify();
  };

  const write = () => {
    waiting = false;
    const value = current;
    guard(async () => {
      try {
        await browser.storage.local.set({ [STORAGE_KEY]: value });
        saved = value;
      } catch (error) {
        // The change is already in the copy, and would show for a moment after a refresh.
        writeCopy(saved);
        if (connected()) throw error;
        notify();
      }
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
      if (area !== 'local' || !changes[STORAGE_KEY]) return;
      const incoming = clean(changes[STORAGE_KEY].newValue);
      if (waiting) return void (saved = incoming);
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
    /** While this is false, a change only shows in this tab, and only until it is refreshed. */
    get connected() {
      return connected();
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
      saved = base;
      current = kept.splice(0).reduce((settings, change) => clean(change(settings)), base);
      writeCopy(current);
      if (!same(current, shown)) notify();
      save();
    },
    update(change: (settings: Settings) => Settings) {
      const next = clean(change(current));
      if (same(next, current)) return;
      current = next;
      if (!connected()) return notify();
      writeCopy(current);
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
