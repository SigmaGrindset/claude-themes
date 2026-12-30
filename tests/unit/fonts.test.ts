import { existsSync, readdirSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import type { Family } from '../../src/themes/types';
import { defaultLook } from '../../src/themes';

const FAMILIES: Family[] = ['figtree', 'hanken', 'instrument', 'literata', 'newsreader', 'plexSans', 'plexMono'];
const paper = defaultLook('paper');

class FakeFace {
  constructor(public family: string, public source: unknown, public descriptors: { style: string; weight: string; unicodeRange: string }) {}
  load = () => Promise.resolve(this);
}

let added: FakeFace[];
let asked: string[];
let broken: boolean;
let fonts: typeof import('../../src/fonts');
const error = vi.fn();

beforeEach(async () => {
  added = [];
  asked = [];
  broken = false;
  vi.stubGlobal('FontFace', FakeFace);
  vi.stubGlobal('document', { fonts: { add: (face: FakeFace) => added.push(face) } });
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(new URL(url).pathname);
    if (broken && url.includes('italic')) throw new Error('made up');
    return { arrayBuffer: async () => url };
  });
  vi.spyOn(fakeBrowser.runtime, 'getURL').mockImplementation((path: string) => `chrome-extension://abc${path}`);
  vi.spyOn(console, 'error').mockImplementation(error);
  error.mockClear();
  // What has loaded is remembered for the life of the page, so each test starts a new one.
  vi.resetModules();
  fonts = await import('../../src/fonts');
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('fonts', () => {
  it('names a bundled font first and a font of the computer after it', () => {
    expect(fonts.fontStack.figtree).toBe('"CT Figtree", system-ui, sans-serif');
    for (const family of FAMILIES) expect(fonts.fontStack[family]).toMatch(/^"CT [A-Z][A-Za-z ]+", .*(sans-serif|serif|monospace)$/);
    expect(new Set(Object.values(fonts.fontStack)).size).toBe(FAMILIES.length);
  });

  it('needs the body, display and code fonts of a look, each once', () => {
    expect(fonts.familiesFor(paper)).toEqual(['figtree', 'plexMono']);
    expect(fonts.familiesFor({ ...paper, theme: { ...paper.theme, body: 'instrument', display: 'newsreader' } })).toEqual(['instrument', 'newsreader', 'plexMono']);
    expect(fonts.familiesFor({ ...paper, font: 'literata' })).toEqual(['literata', 'plexMono']);
    expect(fonts.familiesFor({ ...paper, font: 'mono' })).toEqual(['plexMono']);
    expect(fonts.familiesFor({ ...paper, font: 'system' })).toEqual(['plexMono']);
  });

  it('loads every bundled file, and no file is left over', async () => {
    await fonts.loadFonts(FAMILIES);
    expect(error).not.toHaveBeenCalled();
    for (const path of asked) expect(existsSync(`public${path}`), path).toBe(true);
    const files = readdirSync('public/fonts').filter((name) => name.endsWith('.woff2'));
    expect(asked.map((path) => path.replace('/fonts/', '')).sort()).toEqual(files.sort());
    expect(readdirSync('public/fonts').filter((name) => name.endsWith('LICENSE.txt'))).toHaveLength(FAMILIES.length);
  });

  it('covers č ć ž š đ in every family, weight and style', async () => {
    await fonts.loadFonts(FAMILIES);
    const covers = (range: string, letter: string) =>
      range.split(', ').some((part) => {
        const [from, to = from] = part.replace('U+', '').split('-').map((hex) => parseInt(hex, 16));
        return letter.codePointAt(0)! >= from! && letter.codePointAt(0)! <= to!;
      });
    for (const face of added) {
      const same = added.filter((f) => f.family === face.family && f.descriptors.style === face.descriptors.style && f.descriptors.weight === face.descriptors.weight);
      for (const letter of 'čćžšđČĆŽŠĐaZ') expect(same.filter((f) => covers(f.descriptors.unicodeRange, letter)), `${letter} in ${face.family}`).toHaveLength(1);
    }
  });

  it('loads a family once, also when asked again before it is done', async () => {
    await Promise.all([fonts.loadFonts(['figtree']), fonts.loadFonts(['figtree', 'plexMono'])]);
    await fonts.loadFonts(['figtree']);
    expect(asked).toHaveLength(8);
    expect(added).toHaveLength(8);
    expect(added[0]).toMatchObject({ family: 'CT Figtree', descriptors: { style: 'normal', weight: '300 900' } });
  });

  it('adds nothing of a family that fails, reports it once, never rejects, and tries again later', async () => {
    broken = true;
    await expect(fonts.loadFonts(['figtree', 'plexMono'])).resolves.toBeUndefined();
    expect(new Set(added.map((face) => face.family))).toEqual(new Set(['CT Plex Mono']));
    await fonts.loadFonts(['figtree']);
    expect(error).toHaveBeenCalledTimes(1);
    expect(error.mock.lastCall![0]).toContain('CT Figtree');
    broken = false;
    await fonts.loadFonts(['figtree']);
    expect(added.filter((face) => face.family === 'CT Figtree')).toHaveLength(4);
    expect(error).toHaveBeenCalledTimes(1);
  });

  it('never rejects when the extension was updated while the page stayed open', async () => {
    vi.spyOn(fakeBrowser.runtime, 'getURL').mockImplementation(() => {
      throw new Error('Extension context invalidated.');
    });
    await expect(fonts.loadFonts(['figtree'])).resolves.toBeUndefined();
    expect(error).toHaveBeenCalledTimes(1);
  });
});
